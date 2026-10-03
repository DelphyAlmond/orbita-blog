"""Image uploads for post covers and the rich-text editor."""

from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from ..config import settings
from ..constants import ALLOWED_IMAGE_TYPES
from ..deps import require_author
from ..models import User
from ..schemas import MediaUploadResponse

router = APIRouter(prefix="/media", tags=["media"])


@router.post("/upload", response_model=MediaUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    _author: User = Depends(require_author),
) -> MediaUploadResponse:
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only JPEG, PNG, WebP, GIF or SVG images are allowed",
        )

    max_bytes = settings.max_upload_mb * 1024 * 1024
    data = await file.read(max_bytes + 1)
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File is empty")
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Image is larger than {settings.max_upload_mb} MB",
        )

    extension = ALLOWED_IMAGE_TYPES[content_type]
    stored_name = f"{uuid.uuid4().hex}{extension}"
    media_dir = Path(settings.media_dir)
    media_dir.mkdir(parents=True, exist_ok=True)
    (media_dir / stored_name).write_bytes(data)

    return MediaUploadResponse(
        url=f"/media/{stored_name}",
        filename=file.filename or stored_name,
        size=len(data),
    )
