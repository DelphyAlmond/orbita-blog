"""Application settings loaded from environment variables / .env file."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Runtime configuration of the Orbita API."""

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "Orbita Blog API"
    version: str = "1.0.0"
    environment: str = "development"

    database_url: str = f"sqlite:///{(BASE_DIR / 'orbita.db').as_posix()}"
    auto_create_tables: bool = True

    jwt_secret: str = "orbita-dev-secret-change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    refresh_token_days: int = 7
    cookie_secure: bool = False

    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
    )

    media_dir: str = str(BASE_DIR / "media")
    max_upload_mb: int = 5

    # LLM provider (OpenAI-compatible chat completions API). Empty URL disables it
    # and the local extractive summarizer takes over.
    llm_api_url: str = ""
    llm_api_key: str = ""
    llm_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 20.0

    seed_author_username: str = "valin3story"
    seed_author_password: str = "orbita2026"
    seed_reader_username: str = "reader"
    seed_reader_password: str = "orbita2026"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
