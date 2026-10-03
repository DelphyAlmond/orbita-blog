"""Public post endpoints: feed, post page, comments, likes, bookmarks and AI summary."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import CATEGORIES
from ..database import get_db
from ..deps import get_current_user, get_current_user_optional
from ..models import Bookmark, Comment, Like, Post, User
from ..schemas import (
    AiSummaryResponse,
    BookmarkState,
    CategoryRead,
    CommentCreate,
    CommentRead,
    LikeState,
    PostAuthor,
    PostListResponse,
    PostRead,
    PostSummaryRequest,
)
from ..serializers import post_to_list_item, post_to_read
from ..services.summarizer import strip_html
from ..services.summary_service import get_or_create_summary

router = APIRouter(tags=["posts"])


def _visible_post(db: Session, slug: str, user: User | None) -> Post:
    post = db.scalar(select(Post).options(selectinload(Post.author)).where(Post.slug == slug))
    if post is None or (post.status != "published" and (user is None or user.id != post.author_id)):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


@router.get("/categories", response_model=list[CategoryRead])
def list_categories(db: Session = Depends(get_db)) -> list[CategoryRead]:
    rows = db.execute(
        select(Post.category, func.count(Post.id))
        .where(Post.status == "published")
        .group_by(Post.category)
    ).all()
    counts = {category: count for category, count in rows}
    return [CategoryRead(name=category, count=counts.get(category, 0)) for category in CATEGORIES]


@router.get("/posts", response_model=PostListResponse)
def list_posts(
    category: str | None = None,
    search: str | None = None,
    author: str | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user_optional),
) -> PostListResponse:
    query = select(Post).join(User, Post.author_id == User.id).where(Post.status == "published")
    if category:
        query = query.where(Post.category == category.strip().lower())
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(
            or_(
                Post.title.ilike(pattern),
                Post.content_text.ilike(pattern),
                Post.summary.ilike(pattern),
            )
        )
    if author:
        query = query.where(User.username == author.strip())

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    posts = (
        db.scalars(
            query.options(selectinload(Post.author))
            .order_by(Post.published_at.desc(), Post.id.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
        .unique()
        .all()
    )
    items = [post_to_list_item(db, post, user) for post in posts]
    pages = max(1, (total + size - 1) // size)
    return PostListResponse(items=items, total=total, page=page, size=size, pages=pages)


@router.get("/posts/{slug}", response_model=PostRead)
def get_post(
    slug: str,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user_optional),
) -> PostRead:
    post = _visible_post(db, slug, user)
    post.views += 1
    db.commit()
    return post_to_read(db, post, user)


@router.get("/posts/{slug}/comments", response_model=list[CommentRead])
def list_comments(slug: str, db: Session = Depends(get_db)) -> list[CommentRead]:
    post = _visible_post(db, slug, None)
    comments = (
        db.scalars(
            select(Comment)
            .options(selectinload(Comment.user))
            .where(Comment.post_id == post.id)
            .order_by(Comment.created_at.asc(), Comment.id.asc())
        )
        .unique()
        .all()
    )
    return [
        CommentRead(
            id=comment.id,
            text=comment.text,
            created_at=comment.created_at,
            user=PostAuthor(
                id=comment.user.id,
                username=comment.user.username,
                bio=comment.user.bio,
                avatar_url=comment.user.avatar_url,
            ),
        )
        for comment in comments
    ]


@router.post(
    "/posts/{slug}/comments", response_model=CommentRead, status_code=status.HTTP_201_CREATED
)
def create_comment(
    slug: str,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CommentRead:
    post = _visible_post(db, slug, user)
    comment = Comment(post_id=post.id, user_id=user.id, text=payload.text)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return CommentRead(
        id=comment.id,
        text=comment.text,
        created_at=comment.created_at,
        user=PostAuthor(
            id=user.id, username=user.username, bio=user.bio, avatar_url=user.avatar_url
        ),
    )


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    post = db.get(Post, comment.post_id)
    if comment.user_id != user.id and (post is None or post.author_id != user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    db.delete(comment)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/posts/{slug}/like", response_model=LikeState)
def toggle_like(
    slug: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> LikeState:
    post = _visible_post(db, slug, user)
    existing = db.scalar(select(Like).where(Like.post_id == post.id, Like.user_id == user.id))
    if existing is not None:
        db.delete(existing)
        liked = False
    else:
        db.add(Like(post_id=post.id, user_id=user.id))
        liked = True
    db.commit()
    likes_count = (
        db.scalar(select(func.count()).select_from(Like).where(Like.post_id == post.id)) or 0
    )
    return LikeState(liked=liked, likes_count=likes_count)


@router.post("/posts/{slug}/bookmark", response_model=BookmarkState)
def toggle_bookmark(
    slug: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BookmarkState:
    post = _visible_post(db, slug, user)
    existing = db.scalar(
        select(Bookmark).where(Bookmark.post_id == post.id, Bookmark.user_id == user.id)
    )
    if existing is not None:
        db.delete(existing)
        bookmarked = False
    else:
        db.add(Bookmark(post_id=post.id, user_id=user.id))
        bookmarked = True
    db.commit()
    return BookmarkState(bookmarked=bookmarked)


@router.post("/posts/{slug}/summary", response_model=AiSummaryResponse)
async def summarize_post(
    slug: str,
    payload: PostSummaryRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AiSummaryResponse:
    post = _visible_post(db, slug, user)
    text = post.content_text or strip_html(post.content_html)
    summary, provider, cached = await get_or_create_summary(
        db, text, payload.criteria, payload.max_chars
    )
    return AiSummaryResponse(
        summary=summary,
        provider=provider,
        chars=len(summary),
        criteria=payload.criteria,
        cached=cached,
    )
