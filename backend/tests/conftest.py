"""Pytest fixtures: isolated in-memory database and API test client."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

TMP_DIR = Path(tempfile.mkdtemp(prefix="orbita_test_"))
os.environ.setdefault("DATABASE_URL", f"sqlite:///{(TMP_DIR / 'test.db').as_posix()}")
os.environ.setdefault("MEDIA_DIR", str(TMP_DIR / "media"))
os.environ.setdefault("JWT_SECRET", "test-secret-key-for-pytest-at-least-32-bytes")
os.environ.setdefault("AUTO_CREATE_TABLES", "false")
os.environ.setdefault(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://testserver"
)

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.database import Base, get_db, register_sqlite_functions  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Post, User, utcnow  # noqa: E402
from app.security import create_access_token, hash_password  # noqa: E402
from app.services.summarizer import extractive_summary, strip_html  # noqa: E402

test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
register_sqlite_functions(test_engine)
TestSession = sessionmaker(
    bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False
)

SAMPLE_HTML = """
<h2>Городское утро</h2>
<p>Утро в большом городе начинается с шума трамваев и запаха свежего кофе. Люди спешат на
работу, но самые внимательные замечают, как первые лучи солнца отражаются в окнах домов.
Городское утро — это время, когда ритм мегаполиса ещё мягкий, а улицы кажутся почти
домашними.</p>
<p>Городской парк просыпается вместе с людьми: птицы поют в ветвях, бегуны выбирают свои
маршруты, а продавцы цветов расставляют букеты. Если выйти из дома пораньше, можно увидеть
город таким, каким он был до автомобилей и спешки.</p>
<p>Психологи советуют начинать день с короткой прогулки, чтобы настроить внимание и
снизить тревожность. Городское утро дарит ощущение спокойствия и помогает услышать себя.
Пусть каждое утро будет маленьким путешествием, а город станет вашим союзником.</p>
"""


@pytest.fixture()
def db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db):
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def author(db) -> User:
    user = User(
        username="author",
        email="author@example.com",
        hashed_password=hash_password("secret123"),
        role="author",
        bio="Автор блога",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def reader(db) -> User:
    user = User(
        username="reader",
        email="reader@example.com",
        hashed_password=hash_password("secret123"),
        role="reader",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def other_reader(db) -> User:
    user = User(
        username="reader2",
        email="reader2@example.com",
        hashed_password=hash_password("secret123"),
        role="reader",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture()
def headers():
    def _make(user: User) -> dict[str, str]:
        token = create_access_token(user.id, user.username, user.role)
        return {"Authorization": f"Bearer {token}"}

    return _make


@pytest.fixture()
def sample_post(db, author) -> Post:
    text = strip_html(SAMPLE_HTML)
    post = Post(
        slug="sample-post",
        title="Городское утро",
        content_html=SAMPLE_HTML.strip(),
        content_text=text,
        summary=extractive_summary(text, 480),
        cover_url="/covers/post-photo.jpg",
        category="lifestyle",
        quote="Утро задаёт тон дня",
        quote_author="author",
        track_title="Morning Orbit",
        track_artist="authors",
        status="published",
        views=10,
        author_id=author.id,
        published_at=utcnow(),
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post
