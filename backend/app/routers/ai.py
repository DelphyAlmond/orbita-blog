"""AI summarization endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import AiSummaryRequest, AiSummaryResponse
from ..services.summary_service import get_or_create_summary

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/summarize", response_model=AiSummaryResponse)
async def summarize_text_endpoint(
    payload: AiSummaryRequest,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> AiSummaryResponse:
    summary, provider, cached = await get_or_create_summary(
        db, payload.text.strip(), payload.criteria, payload.max_chars
    )
    return AiSummaryResponse(
        summary=summary,
        provider=provider,
        chars=len(summary),
        criteria=payload.criteria,
        cached=cached,
    )
