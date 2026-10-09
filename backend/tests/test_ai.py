"""Tests for AI summary endpoints, caching and LLM fallback."""

from __future__ import annotations

import asyncio

from app.config import settings
from app.services import summarizer
from app.services.summarizer import summarize_text

LONG_TEXT = (
    "Утренний город просыпается медленно. Трамваи выходят на маршруты, пекарни включают "
    "свет, а дворники шуршат листвой. Люди спешат на работу, но самые внимательные "
    "замечают, как первые лучи солнца отражаются в окнах домов. Городское утро — это "
    "время, когда ритм мегаполиса ещё мягкий, а улицы кажутся почти домашними. "
    "Психологи советуют начинать день с короткой прогулки, чтобы настроить внимание и "
    "снизить тревожность. Пусть каждое утро будет маленьким путешествием, а город "
    "станет вашим союзником."
)


def test_summarize_requires_authentication(client):
    response = client.post("/api/ai/summarize", json={"text": LONG_TEXT})
    assert response.status_code == 401


def test_summarize_validates_input(client, headers, reader):
    headers_value = headers(reader)
    assert (
        client.post(
            "/api/ai/summarize", headers=headers_value, json={"text": "коротко"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/ai/summarize",
            headers=headers_value,
            json={"text": LONG_TEXT, "max_chars": 50},
        ).status_code
        == 422
    )


def test_summarize_returns_extractive_summary_and_caches(client, headers, reader):
    first = client.post(
        "/api/ai/summarize", headers=headers(reader), json={"text": LONG_TEXT, "max_chars": 200}
    )
    assert first.status_code == 200
    body = first.json()
    assert body["provider"] == "extractive"
    assert body["chars"] == len(body["summary"])
    assert 0 < body["chars"] <= 200
    assert body["cached"] is False

    second = client.post(
        "/api/ai/summarize", headers=headers(reader), json={"text": LONG_TEXT, "max_chars": 200}
    )
    assert second.json()["cached"] is True
    assert second.json()["summary"] == body["summary"]


def test_summarize_with_criteria_uses_separate_cache(client, headers, reader):
    default = client.post(
        "/api/ai/summarize", headers=headers(reader), json={"text": LONG_TEXT, "max_chars": 160}
    ).json()
    with_criteria = client.post(
        "/api/ai/summarize",
        headers=headers(reader),
        json={"text": LONG_TEXT, "max_chars": 160, "criteria": "психологи, прогулка"},
    ).json()
    assert with_criteria["criteria"] == "психологи, прогулка"
    assert with_criteria["cached"] is False
    assert (
        "психологи" in with_criteria["summary"].lower()
        or "прогулк" in with_criteria["summary"].lower()
    )
    again = client.post(
        "/api/ai/summarize",
        headers=headers(reader),
        json={"text": LONG_TEXT, "max_chars": 160, "criteria": "психологи, прогулка"},
    ).json()
    assert again["cached"] is True
    assert default["summary"]


def test_post_summary_endpoint(client, headers, reader, sample_post):
    assert client.post("/api/posts/sample-post/summary", json={}).status_code == 401
    response = client.post(
        "/api/posts/sample-post/summary",
        headers=headers(reader),
        json={"max_chars": 200, "criteria": "утро"},
    )
    assert response.status_code == 200
    body = response.json()
    assert 0 < body["chars"] <= 200
    assert body["provider"] in {"extractive", "llm"}
    assert (
        client.post("/api/posts/missing/summary", headers=headers(reader), json={}).status_code
        == 404
    )


def test_draft_summary_is_available_to_author_only(client, db, headers, author, reader):
    from app.models import Post

    post = Post(
        slug="draft-summary",
        title="Черновик для выжимки",
        content_html="<p>" + LONG_TEXT + "</p>",
        content_text=LONG_TEXT,
        status="draft",
        author_id=author.id,
    )
    db.add(post)
    db.commit()
    assert (
        client.post(
            "/api/posts/draft-summary/summary", headers=headers(reader), json={}
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/posts/draft-summary/summary", headers=headers(author), json={}
        ).status_code
        == 200
    )


def test_llm_provider_used_when_configured(monkeypatch):
    async def fake_llm(text, criteria, max_chars):
        return "Живая выжимка от LLM"

    monkeypatch.setattr(settings, "llm_api_url", "https://llm.example.com/v1/chat/completions")
    monkeypatch.setattr(summarizer, "_llm_summary", fake_llm)
    summary, provider = asyncio.run(summarize_text(LONG_TEXT, None, 200))
    assert summary == "Живая выжимка от LLM"
    assert provider == "llm"


def test_llm_failure_falls_back_to_extractive(monkeypatch):
    async def broken_llm(text, criteria, max_chars):
        raise RuntimeError("provider is down")

    monkeypatch.setattr(settings, "llm_api_url", "https://llm.example.com/v1/chat/completions")
    monkeypatch.setattr(summarizer, "_llm_summary", broken_llm)
    summary, provider = asyncio.run(summarize_text(LONG_TEXT, None, 180))
    assert provider == "extractive"
    assert 0 < len(summary) <= 180
