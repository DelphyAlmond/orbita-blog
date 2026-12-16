"""AI summary module: LLM provider client with an offline extractive fallback."""

from __future__ import annotations

import hashlib
import html
import re
from collections import Counter

import httpx

from ..config import settings

STOPWORDS = set(
    """и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только
    ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть
    был него до вас нибудь опять уж вам сказал ведь там потом себя ничего ей может они тут где
    есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда
    кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас
    были куда зачем всех никогда можно при наконец два об другой хоть после над больше тот через
    эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда
    лучше чуть том нельзя такой им более всегда конечно всю между the a an and or but if in on at
    to of for with is are was were be been being this that these those it its as by from not no
    yes you your we our they their he she his her i me my""".split()
)

SENTENCE_SPLIT = re.compile(r"(?<=[.!?…])\s+")
WORD_RE = re.compile(r"[A-Za-zА-Яа-яЁё0-9-]+")


def strip_html(value: str) -> str:
    """Convert HTML markup to clean plain text."""
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", value, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def split_sentences(text: str) -> list[str]:
    sentences = [part.strip() for part in SENTENCE_SPLIT.split(text) if part.strip()]
    return sentences


def tokenize(text: str) -> list[str]:
    return [
        word.lower()
        for word in WORD_RE.findall(text)
        if len(word) > 2 and word.lower() not in STOPWORDS
    ]


def text_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def extractive_summary(text: str, max_chars: int = 442, criteria: str | None = None) -> str:
    """Build a compact extractive summary that keeps the key meaning of the text.

    Sentences are ranked by term frequency, position and optional user criteria
    keywords. The best sentences are then placed in their original order so the
    result reads as a coherent text, not as a random set of phrases.
    """
    plain = strip_html(text)
    if not plain:
        return ""
    if len(plain) <= max_chars:
        return plain

    sentences = [s for s in split_sentences(plain) if len(s) >= 20]
    if not sentences:
        return plain[: max_chars - 1].rstrip() + "…"

    word_freq = Counter(tokenize(plain))
    criteria_words = set(tokenize(criteria or ""))

    scored: list[tuple[float, int, str]] = []
    for index, sentence in enumerate(sentences):
        tokens = tokenize(sentence)
        if not tokens:
            continue
        base_score = sum(word_freq[t] for t in set(tokens)) / (len(tokens) ** 0.5)
        score = base_score * (1.6 if index == 0 else 1.0)
        if criteria_words:
            overlap = len(criteria_words.intersection(word.lower() for word in tokens))
            score += overlap * 4.0
        scored.append((score, index, sentence))

    if not scored:
        return plain[: max_chars - 1].rstrip() + "…"

    scored.sort(key=lambda item: (-item[0], item[1]))
    chosen_indexes: list[int] = []
    used_chars = 0
    for _, index, sentence in scored:
        addition = len(sentence) + (1 if chosen_indexes else 0)
        if used_chars + addition <= max_chars:
            chosen_indexes.append(index)
            used_chars += addition
        if used_chars >= max_chars * 0.92:
            break

    if not chosen_indexes:
        first = sentences[0]
        return first[: max_chars - 1].rstrip() + "…"

    chosen_indexes.sort()
    summary = " ".join(sentences[i] for i in chosen_indexes).strip()
    if len(summary) > max_chars:
        summary = summary[: max_chars - 1].rstrip() + "…"
    return summary


async def _llm_summary(text: str, criteria: str | None, max_chars: int) -> str:
    instructions = (
        "Ты — редактор блога Orbita. Сделай живую, ёмкую выжимку текста на русском языке. "
        "Сохрани главный смысл, не пиши сухо и пресно, не добавляй того, чего нет в тексте. "
        f"Длина — не более {max_chars} символов, включая пробелы."
    )
    if criteria:
        instructions += f" Особый акцент: {criteria}."
    payload = {
        "model": settings.llm_model,
        "temperature": 0.4,
        "messages": [
            {"role": "system", "content": instructions},
            {"role": "user", "content": text[:12000]},
        ],
    }
    headers = {"Content-Type": "application/json"}
    if settings.llm_api_key:
        headers["Authorization"] = f"Bearer {settings.llm_api_key}"

    async with httpx.AsyncClient(timeout=settings.llm_timeout_seconds) as client:
        response = await client.post(settings.llm_api_url, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()
    content = data["choices"][0]["message"]["content"].strip()
    if not content:
        raise ValueError("LLM returned an empty response")
    return content[:max_chars].strip()


async def summarize_text(
    text: str, criteria: str | None = None, max_chars: int = 442
) -> tuple[str, str]:
    """Summarize text and return (summary, provider).

    Uses an OpenAI-compatible LLM API when ``LLM_API_URL`` is configured; if the
    call fails or the URL is empty, falls back to the local extractive algorithm.
    """
    if settings.llm_api_url:
        try:
            return await _llm_summary(text, criteria, max_chars), "llm"
        except Exception:  # noqa: BLE001 - provider failure must not break the API
            pass
    return extractive_summary(text, max_chars=max_chars, criteria=criteria), "extractive"
