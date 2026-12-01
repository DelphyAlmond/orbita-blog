# Changelog

Все значимые изменения проекта Orbita. Формат основан на [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/),
версии — по [Semantic Versioning](https://semver.org/lang/ru/).

## [1.0.0] — 2026-12-08

### Added
- Backend FastAPI: аутентификация (JWT access + refresh cookie с ротацией), CRUD статей, категории,
  поиск, комментарии, лайки, закладки, подписки на авторов, загрузка изображений.
- Модуль AI-выжимки: OpenAI-совместимый LLM-провайдер и офлайн экстрактивный алгоритм,
  критерии пользователя, ограничение длины, кэширование в БД.
- Alembic-миграции и демо-данные (автор `valin3story`, читатель `reader`, 6 статей).
- Frontend React + Vite + Tailwind: лента по макету Figma («Shelter / MainFeedPage»),
  страница статьи, подписки, профиль, вход/регистрация, панель автора с Tiptap,
  AI-суммаризатор, тёмная/светлая тема, адаптивная вёрстка.
- Тесты: 90 backend (pytest), 41 frontend (Vitest), 4 E2E-сценария (Playwright).
- CI/CD: lint, тесты и покрытие, сборка, E2E, Docker, метрики качества, commitlint,
  релизный workflow и публикация образов в GHCR.
- Документация: README, архитектура, процесс разработки, тестирование.

### Security
- Access-токен хранится только в памяти клиента, refresh-токен — в httpOnly cookie.
- Пароли хешируются bcrypt, загрузки валидируются по MIME-типу и размеру.
