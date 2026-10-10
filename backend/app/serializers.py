"""Helpers that convert ORM objects into API response models."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Bookmark, Comment, Like, Post, Subscription, User
from .schemas import AuthorRead, PostAuthor, PostListItem, PostRead


def reading_minutes(text: str) -> int:
    words = len(text.split())
    return max(1, round(words / 180))


def _author(user: User) -> PostAuthor:
    return PostAuthor(id=user.id, username=user.username, bio=user.bio, avatar_url=user.avatar_url)


def _counts(db: Session, post: Post) -> tuple[int, int]:
    likes = db.scalar(select(func.count()).select_from(Like).where(Like.post_id == post.id)) or 0
    comments = (
        db.scalar(select(func.count()).select_from(Comment).where(Comment.post_id == post.id)) or 0
    )
    return likes, comments


def _flags(db: Session, post: Post, user: User | None) -> tuple[bool, bool]:
    if user is None:
        return False, False
    liked = (
        db.scalar(select(Like.id).where(Like.post_id == post.id, Like.user_id == user.id))
        is not None
    )
    bookmarked = (
        db.scalar(
            select(Bookmark.id).where(Bookmark.post_id == post.id, Bookmark.user_id == user.id)
        )
        is not None
    )
    return liked, bookmarked


def post_to_read(db: Session, post: Post, user: User | None = None) -> PostRead:
    likes, comments = _counts(db, post)
    liked, bookmarked = _flags(db, post, user)
    return PostRead(
        id=post.id,
        slug=post.slug,
        title=post.title,
        content_html=post.content_html,
        content_text=post.content_text,
        summary=post.summary,
        cover_url=post.cover_url,
        category=post.category,
        quote=post.quote,
        quote_author=post.quote_author,
        track_title=post.track_title,
        track_artist=post.track_artist,
        status=post.status,
        views=post.views,
        created_at=post.created_at,
        updated_at=post.updated_at,
        published_at=post.published_at,
        author=_author(post.author),
        likes_count=likes,
        comments_count=comments,
        is_liked=liked,
        is_bookmarked=bookmarked,
        reading_minutes=reading_minutes(post.content_text or post.content_html),
    )


def post_to_list_item(db: Session, post: Post, user: User | None = None) -> PostListItem:
    likes, comments = _counts(db, post)
    liked, bookmarked = _flags(db, post, user)
    return PostListItem(
        id=post.id,
        slug=post.slug,
        title=post.title,
        summary=post.summary,
        cover_url=post.cover_url,
        category=post.category,
        quote=post.quote,
        quote_author=post.quote_author,
        track_title=post.track_title,
        track_artist=post.track_artist,
        views=post.views,
        published_at=post.published_at,
        author=_author(post.author),
        likes_count=likes,
        comments_count=comments,
        is_liked=liked,
        is_bookmarked=bookmarked,
        reading_minutes=reading_minutes(post.content_text or post.content_html),
    )


def author_to_read(db: Session, user: User) -> AuthorRead:
    subscribers = (
        db.scalar(
            select(func.count()).select_from(Subscription).where(Subscription.author_id == user.id)
        )
        or 0
    )
    posts = (
        db.scalar(
            select(func.count())
            .select_from(Post)
            .where(Post.author_id == user.id, Post.status == "published")
        )
        or 0
    )
    return AuthorRead(
        id=user.id,
        username=user.username,
        bio=user.bio,
        avatar_url=user.avatar_url,
        subscribers_count=subscribers,
        posts_count=posts,
    )
