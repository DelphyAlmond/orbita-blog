"""Authors, subscriptions and personal collections."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..database import get_db
from ..deps import get_current_user
from ..models import Bookmark, Post, Subscription, User
from ..schemas import (
    AuthorRead,
    PostListItem,
    SubscriptionsResponse,
    SubscriptionState,
)
from ..serializers import author_to_read, post_to_list_item

router = APIRouter(tags=["authors"])


@router.get("/authors", response_model=list[AuthorRead])
def list_authors(db: Session = Depends(get_db)) -> list[AuthorRead]:
    authors = db.scalars(select(User).where(User.role == "author").order_by(User.username)).all()
    return [author_to_read(db, author) for author in authors]


@router.get("/authors/{username}", response_model=AuthorRead)
def get_author(username: str, db: Session = Depends(get_db)) -> AuthorRead:
    author = db.scalar(select(User).where(User.username == username, User.role == "author"))
    if author is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found")
    return author_to_read(db, author)


@router.post("/authors/{username}/subscribe", response_model=SubscriptionState)
def toggle_subscription(
    username: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SubscriptionState:
    author = db.scalar(select(User).where(User.username == username, User.role == "author"))
    if author is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found")
    if author.id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot subscribe to yourself"
        )

    existing = db.scalar(
        select(Subscription).where(
            Subscription.subscriber_id == user.id, Subscription.author_id == author.id
        )
    )
    if existing is not None:
        db.delete(existing)
        subscribed = False
    else:
        db.add(Subscription(subscriber_id=user.id, author_id=author.id))
        subscribed = True
    db.commit()

    subscribers_count = (
        db.scalar(
            select(func.count())
            .select_from(Subscription)
            .where(Subscription.author_id == author.id)
        )
        or 0
    )
    return SubscriptionState(subscribed=subscribed, subscribers_count=subscribers_count)


@router.get("/users/me/bookmarks", response_model=list[PostListItem])
def my_bookmarks(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[PostListItem]:
    posts = (
        db.scalars(
            select(Post)
            .join(Bookmark, Bookmark.post_id == Post.id)
            .options(selectinload(Post.author))
            .where(Bookmark.user_id == user.id, Post.status == "published")
            .order_by(Bookmark.created_at.desc())
        )
        .unique()
        .all()
    )
    return [post_to_list_item(db, post, user) for post in posts]


@router.get("/users/me/subscriptions", response_model=SubscriptionsResponse)
def my_subscriptions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SubscriptionsResponse:
    authors = db.scalars(
        select(User)
        .join(Subscription, Subscription.author_id == User.id)
        .where(Subscription.subscriber_id == user.id)
        .order_by(User.username)
    ).all()
    author_ids = [author.id for author in authors]
    posts: list[Post] = []
    if author_ids:
        posts = (
            db.scalars(
                select(Post)
                .options(selectinload(Post.author))
                .where(Post.author_id.in_(author_ids), Post.status == "published")
                .order_by(Post.published_at.desc())
                .limit(30)
            )
            .unique()
            .all()
        )
    return SubscriptionsResponse(
        authors=[author_to_read(db, author) for author in authors],
        posts=[post_to_list_item(db, post, user) for post in posts],
    )
