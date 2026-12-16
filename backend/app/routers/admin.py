"""Author-only endpoints: post management (CRUD) and dashboard statistics."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..database import get_db
from ..deps import require_author
from ..models import Comment, Like, Post, User, utcnow
from ..schemas import AdminStats, PostCreate, PostRead, PostUpdate
from ..serializers import post_to_read
from ..services.summarizer import strip_html
from ..services.summary_service import get_or_create_summary
from ..slug import unique_slug

router = APIRouter(tags=["admin"])


def _load_post(db: Session, post_id: int) -> Post:
    post = db.scalar(select(Post).options(selectinload(Post.author)).where(Post.id == post_id))
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


async def _resolve_summary(db: Session, content_text: str, summary: str | None) -> tuple[str, str]:
    if summary and summary.strip():
        return summary.strip(), "manual"
    if not content_text:
        return "", "empty"
    result, provider, _cached = await get_or_create_summary(db, content_text, None, 460)
    return result, provider


@router.get("/admin/posts", response_model=list[PostRead])
def admin_list_posts(
    db: Session = Depends(get_db),
    _author: User = Depends(require_author),
) -> list[PostRead]:
    posts = (
        db.scalars(
            select(Post)
            .options(selectinload(Post.author))
            .order_by(Post.updated_at.desc(), Post.id.desc())
        )
        .unique()
        .all()
    )
    return [post_to_read(db, post) for post in posts]


@router.get("/admin/stats", response_model=AdminStats)
def admin_stats(
    db: Session = Depends(get_db),
    _author: User = Depends(require_author),
) -> AdminStats:
    def count(model) -> int:
        return db.scalar(select(func.count()).select_from(model)) or 0

    return AdminStats(
        posts_total=count(Post),
        posts_published=db.scalar(
            select(func.count()).select_from(Post).where(Post.status == "published")
        )
        or 0,
        posts_draft=db.scalar(select(func.count()).select_from(Post).where(Post.status == "draft"))
        or 0,
        users_total=count(User),
        comments_total=count(Comment),
        likes_total=count(Like),
    )


@router.post("/posts", response_model=PostRead, status_code=status.HTTP_201_CREATED)
async def create_post(
    payload: PostCreate,
    db: Session = Depends(get_db),
    author: User = Depends(require_author),
) -> PostRead:
    content_text = strip_html(payload.content_html)
    summary, _provider = await _resolve_summary(db, content_text, payload.summary)
    post = Post(
        slug=unique_slug(db, payload.slug or payload.title),
        title=payload.title.strip(),
        content_html=payload.content_html,
        content_text=content_text,
        summary=summary,
        cover_url=payload.cover_url,
        category=payload.category,
        quote=payload.quote,
        quote_author=payload.quote_author,
        track_title=payload.track_title,
        track_artist=payload.track_artist,
        status=payload.status,
        author_id=author.id,
        published_at=utcnow() if payload.status == "published" else None,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    post = _load_post(db, post.id)
    return post_to_read(db, post, author)


@router.put("/posts/{post_id}", response_model=PostRead)
async def update_post(
    post_id: int,
    payload: PostUpdate,
    db: Session = Depends(get_db),
    author: User = Depends(require_author),
) -> PostRead:
    post = _load_post(db, post_id)
    if post.author_id != author.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    data = payload.model_dump(exclude_unset=True)
    content_changed = "content_html" in data and data["content_html"] != post.content_html

    if "slug" in data and data["slug"]:
        new_slug = unique_slug(db, data["slug"], exclude_post_id=post.id)
        if new_slug != post.slug:
            post.slug = new_slug
    for field in (
        "title",
        "content_html",
        "cover_url",
        "category",
        "quote",
        "quote_author",
        "track_title",
        "track_artist",
    ):
        if field in data and data[field] is not None:
            setattr(post, field, data[field])

    if content_changed:
        post.content_text = strip_html(post.content_html)

    if "summary" in data and data["summary"] is not None and data["summary"].strip():
        post.summary = data["summary"].strip()
    elif content_changed and post.content_text:
        post.summary, _provider = await _resolve_summary(db, post.content_text, None)

    if "status" in data and data["status"] is not None:
        post.status = data["status"]
        if post.status == "published" and post.published_at is None:
            post.published_at = utcnow()
        elif post.status == "draft":
            post.published_at = None

    db.add(post)
    db.commit()
    db.refresh(post)
    post = _load_post(db, post.id)
    return post_to_read(db, post, author)


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: int,
    db: Session = Depends(get_db),
    author: User = Depends(require_author),
) -> Response:
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    if post.author_id != author.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    db.delete(post)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
