"""Authentication endpoints: register, login, refresh, logout and profile."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import get_current_user
from ..models import RefreshToken, User
from ..schemas import LoginRequest, TokenResponse, UserRead, UserRegister, UserUpdate
from ..security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

REFRESH_COOKIE = "orbita_refresh"
REFRESH_COOKIE_PATH = "/api/auth"


def _issue_tokens(db: Session, user: User, response: Response) -> TokenResponse:
    access_token = create_access_token(user.id, user.username, user.role)
    jti = uuid.uuid4().hex
    refresh_token, expires_at = create_refresh_token(user.id, jti)
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=expires_at))
    db.commit()
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.refresh_token_days * 24 * 3600,
        path=REFRESH_COOKIE_PATH,
    )
    return TokenResponse(access_token=access_token, user=UserRead.model_validate(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegister, response: Response, db: Session = Depends(get_db)
) -> TokenResponse:
    existing = db.scalar(
        select(User).where(
            or_(User.username == payload.username, User.email == payload.email.lower())
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email is already registered",
        )

    user = User(
        username=payload.username,
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        role="reader",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _issue_tokens(db, user, response)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest, response: Response, db: Session = Depends(get_db)
) -> TokenResponse:
    identifier = payload.username.strip().lower()
    user = db.scalar(
        select(User).where(or_(User.username == payload.username.strip(), User.email == identifier))
    )
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    return _issue_tokens(db, user, response)


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),
    db: Session = Depends(get_db),
) -> TokenResponse:
    def reject() -> HTTPException:
        response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH)
        return HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
        )

    if not refresh_token:
        raise reject()
    payload = decode_token(refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise reject()

    jti = payload.get("jti")
    stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
    now = datetime.now(UTC).replace(tzinfo=None)
    if (
        stored is None
        or stored.revoked
        or stored.expires_at <= now
        or str(stored.user_id) != str(payload.get("sub"))
    ):
        raise reject()

    user = db.get(User, stored.user_id)
    if user is None:
        raise reject()

    # Rotate refresh token: the previous one becomes unusable immediately.
    stored.revoked = True
    db.commit()
    return _issue_tokens(db, user, response)


@router.post("/logout")
def logout(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if refresh_token:
        payload = decode_token(refresh_token)
        if payload and payload.get("jti"):
            stored = db.scalar(select(RefreshToken).where(RefreshToken.jti == payload["jti"]))
            if stored is not None:
                stored.revoked = True
                db.commit()
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_COOKIE_PATH)
    return {"detail": "Logged out"}


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserRead:
    if payload.bio is not None:
        current_user.bio = payload.bio
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserRead.model_validate(current_user)
