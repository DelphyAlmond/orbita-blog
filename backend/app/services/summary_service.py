"""Cached summary helper shared by AI endpoints."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import SummaryCache
from .summarizer import summarize_text, text_hash


async def get_or_create_summary(
    db: Session,
    text: str,
    criteria: str | None,
    max_chars: int,
) -> tuple[str, str, bool]:
    """Return (summary, provider, cached). Results are cached in the database by input hash."""
    clean_criteria = (criteria or "").strip()[:300]
    digest = text_hash(text)
    cached = db.scalar(
        select(SummaryCache).where(
            SummaryCache.text_hash == digest,
            SummaryCache.criteria == clean_criteria,
            SummaryCache.max_chars == max_chars,
        )
    )
    if cached is not None:
        return cached.summary, cached.provider, True

    summary, provider = await summarize_text(
        text, criteria=clean_criteria or None, max_chars=max_chars
    )
    db.add(
        SummaryCache(
            text_hash=digest,
            criteria=clean_criteria,
            max_chars=max_chars,
            summary=summary,
            provider=provider,
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return summary, provider, False
