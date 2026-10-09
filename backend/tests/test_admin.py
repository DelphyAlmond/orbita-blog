"""Tests for the author's CRUD API, statistics and media uploads."""

from __future__ import annotations

from app.config import settings
from app.models import Post, User
from app.security import hash_password


def _create_post(client, auth_headers, **overrides):
    payload = {
        "title": "Новый рассвет над городом",
        "content_html": (
            "<p>Город просыпается медленно: дворники шуршат листвой, пекарни включают свет, "
            "а трамваи выходят на маршруты. Новый рассвет над городом дарит надежду и "
            "ощущение, что всё ещё впереди.</p>"
            "<p>Каждый рассвет — это маленькая точка отсчёта, с которой можно начать "
            "что-то важное для себя и для близких людей.</p>"
        ),
        "category": "lifestyle",
        "quote": "Рассвет — лучшее время для планов",
        "quote_author": "author",
        "cover_url": "/covers/travel.svg",
        "status": "published",
    }
    payload.update(overrides)
    return client.post("/api/posts", headers=auth_headers, json=payload)


def test_create_post_requires_author(client, headers, reader):
    assert _create_post(client, headers(reader)).status_code == 403
    assert client.post("/api/posts", json={"title": "Без авторизации"}).status_code == 401


def test_create_post_generates_slug_and_summary(client, headers, author):
    response = _create_post(client, headers(author))
    assert response.status_code == 201
    body = response.json()
    assert body["slug"] == "novyy-rassvet-nad-gorodom"
    assert body["status"] == "published"
    assert body["published_at"] is not None
    assert body["summary"] and len(body["summary"]) <= 480
    assert body["content_text"].startswith("Город просыпается медленно")
    assert body["author"]["username"] == "author"


def test_create_draft_has_no_published_at(client, headers, author):
    response = _create_post(client, headers(author), status="draft", title="Черновик статьи")
    assert response.status_code == 201
    assert response.json()["published_at"] is None


def test_create_post_with_explicit_slug_and_summary(client, headers, author):
    response = _create_post(
        client,
        headers(author),
        slug="custom-slug",
        summary="Короткое ручное описание статьи.",
        title="Другая статья",
    )
    body = response.json()
    assert body["slug"] == "custom-slug"
    assert body["summary"] == "Короткое ручное описание статьи."


def test_unique_slug_on_conflict(client, headers, author):
    first = _create_post(client, headers(author), title="Одинаковый заголовок")
    second = _create_post(client, headers(author), title="Одинаковый заголовок")
    assert first.json()["slug"] == "odinakovyy-zagolovok"
    assert second.json()["slug"] == "odinakovyy-zagolovok-2"


def test_create_post_validation(client, headers, author):
    assert _create_post(client, headers(author), category="unknown").status_code == 422
    assert _create_post(client, headers(author), status="archived").status_code == 422
    assert _create_post(client, headers(author), title="ok").status_code == 422
    assert _create_post(client, headers(author), title="   ").status_code == 422


def test_update_post_title_and_publish(client, headers, author, sample_post):
    response = client.put(
        f"/api/posts/{sample_post.id}",
        headers=headers(author),
        json={"title": "Обновлённое утро", "category": "travel"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "Обновлённое утро"
    assert body["category"] == "travel"

    draft = _create_post(client, headers(author), title="Будущая статья", status="draft").json()
    published = client.put(
        f"/api/posts/{draft['id']}",
        headers=headers(author),
        json={"status": "published"},
    ).json()
    assert published["status"] == "published"
    assert published["published_at"] is not None

    unpublished = client.put(
        f"/api/posts/{draft['id']}", headers=headers(author), json={"status": "draft"}
    ).json()
    assert unpublished["published_at"] is None


def test_update_content_regenerates_summary(client, headers, author, sample_post):
    old_summary = sample_post.summary
    response = client.put(
        f"/api/posts/{sample_post.id}",
        headers=headers(author),
        json={
            "content_html": (
                "<p>Совершенно новый текст о вечернем городе, огнях витрин и тишине "
                "дворов после дождя. Вечерний город зовёт гулять и мечтать.</p>"
            )
        },
    )
    assert response.status_code == 200
    assert response.json()["summary"] != old_summary
    assert "вечернем городе" in response.json()["summary"]


def test_update_slug_and_reject_duplicate_exclusion(client, headers, author):
    first = _create_post(client, headers(author), title="Первый пост").json()
    second = _create_post(client, headers(author), title="Второй пост").json()
    updated = client.put(
        f"/api/posts/{second['id']}", headers=headers(author), json={"slug": first["slug"]}
    )
    assert updated.status_code == 200
    assert updated.json()["slug"] == f"{first['slug']}-2"
    same = client.put(
        f"/api/posts/{first['id']}", headers=headers(author), json={"slug": first["slug"]}
    )
    assert same.json()["slug"] == first["slug"]


def test_update_and_delete_not_found(client, headers, author):
    assert (
        client.put(
            "/api/posts/999", headers=headers(author), json={"title": "Нет поста"}
        ).status_code
        == 404
    )
    assert client.delete("/api/posts/999", headers=headers(author)).status_code == 404


def test_update_and_delete_foreign_post_forbidden(client, db, headers, author):
    other = User(
        username="otherauthor",
        email="other@example.com",
        hashed_password=hash_password("secret123"),
        role="author",
    )
    db.add(other)
    db.commit()
    db.refresh(other)
    post = _create_post(client, headers(other), title="Чужой пост").json()
    denied_update = client.put(
        f"/api/posts/{post['id']}", headers=headers(author), json={"title": "Захват поста"}
    )
    assert denied_update.status_code == 403
    denied_delete = client.delete(f"/api/posts/{post['id']}", headers=headers(author))
    assert denied_delete.status_code == 403


def test_delete_post(client, headers, author, db, sample_post):
    response = client.delete(f"/api/posts/{sample_post.id}", headers=headers(author))
    assert response.status_code == 204
    assert db.get(Post, sample_post.id) is None
    assert client.get("/api/posts/sample-post").status_code == 404


def test_admin_list_includes_drafts(client, db, headers, author, reader, sample_post):
    db.add(
        Post(
            slug="draft-one",
            title="Черновик один",
            content_html="<p>Текст</p>",
            content_text="Текст",
            status="draft",
            author_id=author.id,
        )
    )
    db.commit()
    response = client.get("/api/admin/posts", headers=headers(author))
    assert response.status_code == 200
    slugs = {item["slug"] for item in response.json()}
    assert {"sample-post", "draft-one"} <= slugs
    assert client.get("/api/admin/posts", headers=headers(reader)).status_code == 403


def test_admin_stats(client, headers, author, sample_post):
    stats = client.get("/api/admin/stats", headers=headers(author))
    assert stats.status_code == 200
    body = stats.json()
    assert body["posts_total"] == 1
    assert body["posts_published"] == 1
    assert body["posts_draft"] == 0
    assert body["users_total"] == 1
    assert client.get("/api/admin/stats").status_code == 401


def test_upload_image_success(client, headers, author):
    files = {"file": ("cover.png", b"\x89PNG\r\n\x1a\nfake-image-bytes", "image/png")}
    response = client.post("/api/media/upload", headers=headers(author), files=files)
    assert response.status_code == 201
    body = response.json()
    assert body["url"].startswith("/media/")
    assert body["url"].endswith(".png")
    assert body["size"] > 0
    served = client.get(body["url"])
    assert served.status_code == 200


def test_upload_rejects_non_image_and_empty(client, headers, author):
    bad = client.post(
        "/api/media/upload",
        headers=headers(author),
        files={"file": ("script.txt", b"hello", "text/plain")},
    )
    assert bad.status_code == 400
    empty = client.post(
        "/api/media/upload",
        headers=headers(author),
        files={"file": ("empty.png", b"", "image/png")},
    )
    assert empty.status_code == 400


def test_upload_size_limit_and_role(client, headers, author, reader, monkeypatch):
    monkeypatch.setattr(settings, "max_upload_mb", 0)
    too_big = client.post(
        "/api/media/upload",
        headers=headers(author),
        files={"file": ("big.png", b"12345", "image/png")},
    )
    assert too_big.status_code == 413
    denied = client.post(
        "/api/media/upload",
        headers=headers(reader),
        files={"file": ("cover.png", b"12345", "image/png")},
    )
    assert denied.status_code == 403
