"""Tests for the public feed: filtering, search, pagination, drafts and categories."""

from __future__ import annotations

from app.models import Bookmark, Like, Post, utcnow
from app.services.summarizer import extractive_summary, strip_html


def _publish(db, author, slug, title, category, body, views=0, published_at=None):
    text = strip_html(body)
    post = Post(
        slug=slug,
        title=title,
        content_html=body,
        content_text=text,
        summary=extractive_summary(text, 480),
        category=category,
        status="published",
        author_id=author.id,
        views=views,
        published_at=published_at or utcnow(),
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


def test_feed_empty(client):
    response = client.get("/api/posts")
    assert response.status_code == 200
    body = response.json()
    assert body["items"] == []
    assert body["total"] == 0
    assert body["pages"] == 1


def test_feed_returns_summary_author_and_counts(client, sample_post):
    response = client.get("/api/posts")
    assert response.status_code == 200
    item = response.json()["items"][0]
    assert item["slug"] == "sample-post"
    assert item["author"]["username"] == "author"
    assert item["summary"]
    assert item["likes_count"] == 0
    assert item["comments_count"] == 0
    assert item["reading_minutes"] >= 1


def test_drafts_are_hidden_from_feed(client, db, author, sample_post):
    db.add(
        Post(
            slug="draft-post",
            title="Черновик",
            content_html="<p>Текст черновика</p>",
            content_text="Текст черновика",
            status="draft",
            author_id=author.id,
        )
    )
    db.commit()
    response = client.get("/api/posts")
    assert response.json()["total"] == 1
    assert [item["slug"] for item in response.json()["items"]] == ["sample-post"]


def test_filter_by_category(client, db, author, sample_post):
    _publish(db, author, "travel-post", "Путешествие", "travel", "<p>Дорога и море.</p>")
    response = client.get("/api/posts", params={"category": "travel"})
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["slug"] == "travel-post"


def test_filter_category_is_case_insensitive(client, sample_post):
    response = client.get("/api/posts", params={"category": "LIFESTYLE"})
    assert response.json()["total"] == 1


def test_search_by_title_and_content(client, db, author, sample_post):
    _publish(
        db,
        author,
        "coffee-post",
        "Кофейная история",
        "lifestyle",
        "<p>Разговор о свежем кофе и утреннем свете.</p>",
    )
    by_title = client.get("/api/posts", params={"search": "кофейная"})
    assert [item["slug"] for item in by_title.json()["items"]] == ["coffee-post"]
    by_content = client.get("/api/posts", params={"search": "трамваев"})
    assert [item["slug"] for item in by_content.json()["items"]] == ["sample-post"]
    empty = client.get("/api/posts", params={"search": "несуществующееслово"})
    assert empty.json()["total"] == 0


def test_filter_by_author(client, db, author, reader, sample_post):
    _publish(db, reader, "reader-post", "Пост читателя", "books", "<p>Книги и полки.</p>")
    response = client.get("/api/posts", params={"author": "reader"})
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["author"]["username"] == "reader"


def test_pagination(client, db, author, sample_post):
    for index in range(4):
        _publish(
            db,
            author,
            f"post-{index}",
            f"Публикация {index}",
            "lifestyle",
            f"<p>Текст публикации номер {index} про утро и город.</p>",
        )
    first = client.get("/api/posts", params={"page": 1, "size": 2})
    assert first.json()["total"] == 5
    assert first.json()["pages"] == 3
    assert len(first.json()["items"]) == 2
    last = client.get("/api/posts", params={"page": 3, "size": 2})
    assert len(last.json()["items"]) == 1
    assert last.json()["page"] == 3


def test_pagination_validation(client):
    assert client.get("/api/posts", params={"page": 0}).status_code == 422
    assert client.get("/api/posts", params={"size": 100}).status_code == 422


def test_get_post_increments_views(client, sample_post):
    response = client.get("/api/posts/sample-post")
    assert response.status_code == 200
    assert response.json()["views"] == 11
    again = client.get("/api/posts/sample-post")
    assert again.json()["views"] == 12


def test_get_post_returns_content_and_author(client, sample_post):
    body = client.get("/api/posts/sample-post").json()
    assert body["title"] == "Городское утро"
    assert "<h2>" in body["content_html"]
    assert body["author"]["username"] == "author"
    assert body["quote"] == "Утро задаёт тон дня"


def test_missing_post_returns_404(client):
    response = client.get("/api/posts/does-not-exist")
    assert response.status_code == 404


def test_draft_is_hidden_from_anonymous_and_readers(client, db, author, reader, headers):
    db.add(
        Post(
            slug="secret-draft",
            title="Секретный черновик",
            content_html="<p>Скоро</p>",
            content_text="Скоро",
            status="draft",
            author_id=author.id,
        )
    )
    db.commit()
    assert client.get("/api/posts/secret-draft").status_code == 404
    assert client.get("/api/posts/secret-draft", headers=headers(reader)).status_code == 404
    assert client.get("/api/posts/secret-draft", headers=headers(author)).status_code == 200


def test_categories_returns_all_with_counts(client, db, author, sample_post):
    _publish(db, author, "travel-post", "Путешествие", "travel", "<p>Дорога.</p>")
    response = client.get("/api/categories")
    assert response.status_code == 200
    data = {item["name"]: item["count"] for item in response.json()}
    assert len(data) == 10
    assert data["lifestyle"] == 1
    assert data["travel"] == 1
    assert data["games"] == 0


def test_feed_marks_likes_and_bookmarks_for_current_user(client, db, reader, headers, sample_post):
    db.add(Like(user_id=reader.id, post_id=sample_post.id))
    db.add(Bookmark(user_id=reader.id, post_id=sample_post.id))
    db.commit()
    anonymous = client.get("/api/posts").json()["items"][0]
    assert anonymous["is_liked"] is False
    assert anonymous["is_bookmarked"] is False

    authorized = client.get("/api/posts", headers=headers(reader)).json()["items"][0]
    assert authorized["is_liked"] is True
    assert authorized["is_bookmarked"] is True
    assert authorized["likes_count"] == 1
