"""Tests for registration, login, JWT refresh rotation, logout and profile."""

from __future__ import annotations

from sqlalchemy import select

from app.models import RefreshToken, User
from app.security import hash_password


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_root_reports_docs(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["docs"] == "/docs"


def test_register_returns_token_and_sets_refresh_cookie(client, db):
    response = client.post(
        "/api/auth/register",
        json={"username": "newuser", "email": "new@example.com", "password": "secret123"},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["username"] == "newuser"
    assert body["user"]["role"] == "reader"
    assert "orbita_refresh" in response.cookies
    assert db.scalar(select(User).where(User.username == "newuser")) is not None


def test_register_duplicate_username(client, reader):
    response = client.post(
        "/api/auth/register",
        json={"username": "reader", "email": "another@example.com", "password": "secret123"},
    )
    assert response.status_code == 409
    assert "already registered" in response.json()["detail"]


def test_register_duplicate_email(client, reader):
    response = client.post(
        "/api/auth/register",
        json={"username": "another", "email": "READER@example.com", "password": "secret123"},
    )
    assert response.status_code == 409


def test_register_invalid_email(client):
    response = client.post(
        "/api/auth/register",
        json={"username": "badmail", "email": "not-an-email", "password": "secret123"},
    )
    assert response.status_code == 422


def test_register_short_password(client):
    response = client.post(
        "/api/auth/register",
        json={"username": "shorty", "email": "shorty@example.com", "password": "123"},
    )
    assert response.status_code == 422


def test_login_success_and_me(client, reader):
    response = client.post("/api/auth/login", json={"username": "reader", "password": "secret123"})
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "reader@example.com"


def test_login_by_email(client, reader):
    response = client.post(
        "/api/auth/login", json={"username": "reader@example.com", "password": "secret123"}
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "reader"


def test_login_wrong_password(client, reader):
    response = client.post(
        "/api/auth/login", json={"username": "reader", "password": "wrong-password"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid username or password"


def test_login_unknown_user(client):
    response = client.post("/api/auth/login", json={"username": "ghost", "password": "secret123"})
    assert response.status_code == 401


def test_me_requires_token(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_me_rejects_invalid_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
    assert response.status_code == 401


def test_refresh_rotates_token_and_returns_new_access(client, reader):
    login = client.post("/api/auth/login", json={"username": "reader", "password": "secret123"})
    old_refresh = login.cookies["orbita_refresh"]
    refreshed = client.post("/api/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]
    new_refresh = refreshed.cookies["orbita_refresh"]
    assert new_refresh != old_refresh

    client.cookies.set("orbita_refresh", old_refresh, path="/api/auth")
    reused = client.post("/api/auth/refresh")
    assert reused.status_code == 401


def test_refresh_without_cookie_is_unauthorized(client):
    response = client.post("/api/auth/refresh")
    assert response.status_code == 401


def test_logout_revokes_refresh_token(client, db, reader):
    login = client.post("/api/auth/login", json={"username": "reader", "password": "secret123"})
    assert login.status_code == 200
    response = client.post("/api/auth/logout")
    assert response.status_code == 200
    tokens = db.scalars(select(RefreshToken).where(RefreshToken.user_id == reader.id)).all()
    assert tokens and all(token.revoked for token in tokens)
    client.cookies.clear()
    assert client.post("/api/auth/refresh").status_code == 401


def test_update_me_bio_and_avatar(client, headers, reader):
    response = client.patch(
        "/api/auth/me",
        headers=headers(reader),
        json={"bio": "Новое описание", "avatar_url": "/covers/avatar.jpg"},
    )
    assert response.status_code == 200
    assert response.json()["bio"] == "Новое описание"
    assert response.json()["avatar_url"] == "/covers/avatar.jpg"


def test_password_hash_is_not_plaintext(reader):
    assert reader.hashed_password != "secret123"
    assert reader.hashed_password.startswith("$2")


def test_author_has_author_role(author):
    assert author.role == "author"
    assert hash_password("x") != author.hashed_password
