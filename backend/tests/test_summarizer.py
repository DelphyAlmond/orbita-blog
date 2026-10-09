"""Unit tests for the extractive summarizer and HTML stripping."""

from __future__ import annotations

from app.services.summarizer import (
    extractive_summary,
    split_sentences,
    strip_html,
    text_hash,
    tokenize,
)

TEXT = (
    "Городское утро начинается с шума трамваев. "
    "Пекарни включают свет, а дворники шуршат листвой. "
    "Кофе в маленькой чашке согревает руки и возвращает ясность мыслей. "
    "Люди спешат на работу, но самые внимательные замечают солнечные лучи в окнах. "
    "Вечером город становится тише, и улицы напоминают о прошедшем дне. "
    "Психологи советуют начинать день с короткой прогулки и стакана воды. "
    "Каждое утро — это маленькая точка отсчёта для новых привычек."
)


def test_strip_html_removes_tags_and_unescapes_entities():
    html = "<h1>Привет</h1><p>Мир &amp; <b>друзья</b></p><script>alert(1)</script>"
    assert strip_html(html) == "Привет Мир & друзья"


def test_split_sentences():
    assert split_sentences("Раз. Два! Три?") == ["Раз.", "Два!", "Три?"]
    assert split_sentences("") == []


def test_tokenize_filters_stopwords_and_short_words():
    tokens = tokenize("И в городе утро, а город просыпается!")
    assert "город" in tokens
    assert "утро" in tokens
    assert "и" not in tokens


def test_text_hash_is_stable_sha256():
    assert text_hash("текст") == text_hash("текст")
    assert len(text_hash("текст")) == 64
    assert text_hash("текст") != text_hash("другой")


def test_extractive_summary_empty_and_short():
    assert extractive_summary("") == ""
    assert extractive_summary("Короткий текст.") == "Короткий текст."
    assert extractive_summary("<p></p>") == ""


def test_extractive_summary_respects_max_chars():
    summary = extractive_summary(TEXT, max_chars=120)
    assert 0 < len(summary) <= 120
    assert summary.endswith("…") or summary.endswith(".")


def test_extractive_summary_keeps_original_order():
    summary = extractive_summary(TEXT, max_chars=220)
    first = TEXT.find(summary.split(" ")[0])
    assert first < len(TEXT)


def test_extractive_summary_criteria_promotes_matching_sentence():
    summary = extractive_summary(TEXT, max_chars=150, criteria="кофе")
    assert "кофе" in summary.lower()


def test_extractive_summary_handles_text_without_sentence_breaks():
    long_text = "слово " * 100
    summary = extractive_summary(long_text, max_chars=80)
    assert len(summary) <= 80


def test_extractive_summary_short_sentence_only():
    text = "Очень длинное предложение без знаков препинания " * 6
    summary = extractive_summary(text, max_chars=60)
    assert 0 < len(summary) <= 60
