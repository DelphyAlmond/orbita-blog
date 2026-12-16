"""Pydantic schemas — request/response contracts of the Orbita API."""

from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from .constants import CATEGORIES


class UserRegister(BaseModel):
    username: Annotated[str, Field(min_length=2, max_length=32, pattern=r"^[a-zA-Z0-9_.-]+$")]
    email: EmailStr
    password: Annotated[str, Field(min_length=6, max_length=72)]

    @field_validator("password")
    @classmethod
    def password_bytes_limit(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 bytes")
        return value


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: EmailStr
    role: str
    bio: str = ""
    avatar_url: str = ""
    created_at: datetime


class UserUpdate(BaseModel):
    bio: Annotated[str, Field(max_length=500)] | None = None
    avatar_url: Annotated[str, Field(max_length=500)] | None = None


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=72)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class AuthorRead(BaseModel):
    id: int
    username: str
    bio: str = ""
    avatar_url: str = ""
    subscribers_count: int = 0
    posts_count: int = 0


class PostAuthor(BaseModel):
    id: int
    username: str
    bio: str = ""
    avatar_url: str = ""


class CommentCreate(BaseModel):
    text: Annotated[str, Field(min_length=1, max_length=2000)]

    @field_validator("text")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment must not be empty")
        return cleaned


class CommentRead(BaseModel):
    id: int
    text: str
    created_at: datetime
    user: PostAuthor


class PostBase(BaseModel):
    title: Annotated[str, Field(min_length=3, max_length=200)]
    content_html: str = ""
    cover_url: Annotated[str, Field(max_length=500)] = ""
    category: str = "lifestyle"
    quote: Annotated[str, Field(max_length=500)] = ""
    quote_author: Annotated[str, Field(max_length=120)] = ""
    track_title: Annotated[str, Field(max_length=120)] = ""
    track_artist: Annotated[str, Field(max_length=120)] = ""
    status: str = "draft"

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Title must contain at least 3 non-space characters")
        return cleaned

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in CATEGORIES:
            raise ValueError(f"Unknown category. Allowed: {', '.join(CATEGORIES)}")
        return normalized

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in {"draft", "published"}:
            raise ValueError("Status must be 'draft' or 'published'")
        return normalized


class PostCreate(PostBase):
    slug: Annotated[str, Field(max_length=200)] | None = None
    summary: Annotated[str, Field(max_length=1200)] | None = None


class PostUpdate(BaseModel):
    title: Annotated[str, Field(min_length=3, max_length=200)] | None = None
    slug: Annotated[str, Field(max_length=200)] | None = None
    content_html: str | None = None
    summary: Annotated[str, Field(max_length=1200)] | None = None
    cover_url: Annotated[str, Field(max_length=500)] | None = None
    category: str | None = None
    quote: Annotated[str, Field(max_length=500)] | None = None
    quote_author: Annotated[str, Field(max_length=120)] | None = None
    track_title: Annotated[str, Field(max_length=120)] | None = None
    track_artist: Annotated[str, Field(max_length=120)] | None = None
    status: str | None = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Title must contain at least 3 non-space characters")
        return cleaned

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in CATEGORIES:
            raise ValueError(f"Unknown category. Allowed: {', '.join(CATEGORIES)}")
        return normalized

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in {"draft", "published"}:
            raise ValueError("Status must be 'draft' or 'published'")
        return normalized


class PostRead(BaseModel):
    id: int
    slug: str
    title: str
    content_html: str
    content_text: str
    summary: str
    cover_url: str
    category: str
    quote: str
    quote_author: str
    track_title: str
    track_artist: str
    status: str
    views: int
    created_at: datetime
    updated_at: datetime
    published_at: datetime | None
    author: PostAuthor
    likes_count: int
    comments_count: int
    is_liked: bool = False
    is_bookmarked: bool = False
    reading_minutes: int = 1


class PostListItem(BaseModel):
    id: int
    slug: str
    title: str
    summary: str
    cover_url: str
    category: str
    quote: str
    quote_author: str
    track_title: str
    track_artist: str
    views: int
    published_at: datetime | None
    author: PostAuthor
    likes_count: int
    comments_count: int
    is_liked: bool = False
    is_bookmarked: bool = False
    reading_minutes: int = 1


class PostListResponse(BaseModel):
    items: list[PostListItem]
    total: int
    page: int
    size: int
    pages: int


class CategoryRead(BaseModel):
    name: str
    count: int


class LikeState(BaseModel):
    liked: bool
    likes_count: int


class BookmarkState(BaseModel):
    bookmarked: bool


class SubscriptionState(BaseModel):
    subscribed: bool
    subscribers_count: int


class SubscriptionsResponse(BaseModel):
    authors: list[AuthorRead]
    posts: list[PostListItem]


class AiSummaryRequest(BaseModel):
    text: Annotated[str, Field(min_length=30, max_length=50000)]
    criteria: Annotated[str, Field(max_length=300)] | None = None
    max_chars: int = Field(default=442, ge=120, le=1200)


class PostSummaryRequest(BaseModel):
    criteria: Annotated[str, Field(max_length=300)] | None = None
    max_chars: int = Field(default=442, ge=120, le=1200)


class AiSummaryResponse(BaseModel):
    summary: str
    provider: str
    chars: int
    criteria: str | None = None
    cached: bool = False


class AdminStats(BaseModel):
    posts_total: int
    posts_published: int
    posts_draft: int
    users_total: int
    comments_total: int
    likes_total: int


class MediaUploadResponse(BaseModel):
    url: str
    filename: str
    size: int
