"""Unit tests for Russian transliteration slugs."""

from __future__ import annotations

from app.models import Post
from app.slug import slugify, unique_slug


def test_slugify_transliterates_russian():
    assert slugify("Привет, мир! 2026") == "privet-mir-2026"
    assert (
        slugify("Утро, которое начинается с движения") == "utro-kotoroe-nachinaetsya-s-dvizheniya"
    )
    assert slugify("Ёжик и щука") == "ezhik-i-schuka"


def test_slugify_handles_latin_and_punctuation():
    assert slugify("  React + Vite: Guide!  ") == "react-vite-guide"
    assert slugify("!!!") == "post"
    assert len(slugify("a" * 300)) <= 180


def test_unique_slug_appends_suffix(db, author):
    post = Post(slug="hello-world", title="Hello", author_id=author.id)
    db.add(post)
    db.commit()
    db.refresh(post)
    assert unique_slug(db, "Hello World") == "hello-world-2"
    assert unique_slug(db, "Hello World", exclude_post_id=post.id) == "hello-world"
