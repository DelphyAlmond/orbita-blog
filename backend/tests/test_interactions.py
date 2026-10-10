"""Tests for likes, bookmarks, comments, subscriptions and personal collections."""

from __future__ import annotations


def test_like_toggle(client, headers, reader, sample_post):
    first = client.post("/api/posts/sample-post/like", headers=headers(reader))
    assert first.status_code == 200
    assert first.json() == {"liked": True, "likes_count": 1}
    second = client.post("/api/posts/sample-post/like", headers=headers(reader))
    assert second.json() == {"liked": False, "likes_count": 0}


def test_like_requires_authentication(client, sample_post):
    assert client.post("/api/posts/sample-post/like").status_code == 401


def test_like_missing_post_returns_404(client, headers, reader):
    assert client.post("/api/posts/nope/like", headers=headers(reader)).status_code == 404


def test_bookmark_toggle_and_my_bookmarks(client, headers, reader, sample_post):
    added = client.post("/api/posts/sample-post/bookmark", headers=headers(reader))
    assert added.json() == {"bookmarked": True}
    listed = client.get("/api/users/me/bookmarks", headers=headers(reader))
    assert listed.status_code == 200
    assert [item["slug"] for item in listed.json()] == ["sample-post"]
    assert listed.json()[0]["is_bookmarked"] is True

    removed = client.post("/api/posts/sample-post/bookmark", headers=headers(reader))
    assert removed.json() == {"bookmarked": False}
    assert client.get("/api/users/me/bookmarks", headers=headers(reader)).json() == []


def test_my_bookmarks_requires_auth(client):
    assert client.get("/api/users/me/bookmarks").status_code == 401


def test_comment_create_and_list(client, headers, reader, sample_post):
    created = client.post(
        "/api/posts/sample-post/comments",
        headers=headers(reader),
        json={"text": "  Отличная статья!  "},
    )
    assert created.status_code == 201
    assert created.json()["text"] == "Отличная статья!"
    assert created.json()["user"]["username"] == "reader"

    listed = client.get("/api/posts/sample-post/comments")
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    post = client.get("/api/posts/sample-post").json()
    assert post["comments_count"] == 1


def test_comment_requires_auth(client, sample_post):
    response = client.post("/api/posts/sample-post/comments", json={"text": "Привет"})
    assert response.status_code == 401


def test_comment_validation(client, headers, reader, sample_post):
    empty = client.post(
        "/api/posts/sample-post/comments", headers=headers(reader), json={"text": "   "}
    )
    assert empty.status_code == 422
    too_long = client.post(
        "/api/posts/sample-post/comments", headers=headers(reader), json={"text": "a" * 2001}
    )
    assert too_long.status_code == 422


def test_delete_own_comment(client, headers, reader, sample_post):
    created = client.post(
        "/api/posts/sample-post/comments", headers=headers(reader), json={"text": "Удалю"}
    ).json()
    response = client.delete(f"/api/comments/{created['id']}", headers=headers(reader))
    assert response.status_code == 204
    assert client.get("/api/posts/sample-post/comments").json() == []
    assert client.delete("/api/comments/999", headers=headers(reader)).status_code == 404


def test_delete_foreign_comment_forbidden_but_author_can(
    client, headers, reader, other_reader, author, sample_post
):
    created = client.post(
        "/api/posts/sample-post/comments", headers=headers(reader), json={"text": "Мой коммент"}
    ).json()
    denied = client.delete(f"/api/comments/{created['id']}", headers=headers(other_reader))
    assert denied.status_code == 403
    # The author of the post is allowed to moderate comments.
    allowed = client.delete(f"/api/comments/{created['id']}", headers=headers(author))
    assert allowed.status_code == 204


def test_subscribe_toggle_updates_counters(client, headers, reader, author):
    authors_initial = client.get("/api/authors").json()
    assert authors_initial[0]["username"] == "author"
    assert authors_initial[0]["subscribers_count"] == 0

    subscribed = client.post("/api/authors/author/subscribe", headers=headers(reader))
    assert subscribed.status_code == 200
    assert subscribed.json() == {"subscribed": True, "subscribers_count": 1}

    profile = client.get("/api/authors/author").json()
    assert profile["subscribers_count"] == 1

    unsubscribed = client.post("/api/authors/author/subscribe", headers=headers(reader))
    assert unsubscribed.json() == {"subscribed": False, "subscribers_count": 0}


def test_subscribe_requires_auth(client, author):
    assert client.post("/api/authors/author/subscribe").status_code == 401


def test_subscribe_to_self_is_forbidden(client, headers, author):
    response = client.post("/api/authors/author/subscribe", headers=headers(author))
    assert response.status_code == 400


def test_subscribe_unknown_author_404(client, headers, reader):
    assert client.post("/api/authors/ghost/subscribe", headers=headers(reader)).status_code == 404


def test_subscriptions_feed_returns_followed_authors_posts(
    client, headers, reader, author, sample_post
):
    client.post("/api/authors/author/subscribe", headers=headers(reader))
    response = client.get("/api/users/me/subscriptions", headers=headers(reader))
    assert response.status_code == 200
    body = response.json()
    assert [item["username"] for item in body["authors"]] == ["author"]
    assert [item["slug"] for item in body["posts"]] == ["sample-post"]


def test_subscriptions_without_follows_is_empty(client, headers, reader, sample_post):
    body = client.get("/api/users/me/subscriptions", headers=headers(reader)).json()
    assert body == {"authors": [], "posts": []}


def test_subscriptions_requires_auth(client):
    assert client.get("/api/users/me/subscriptions").status_code == 401


def test_get_unknown_author_404(client):
    assert client.get("/api/authors/ghost").status_code == 404
