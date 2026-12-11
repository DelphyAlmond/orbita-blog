# Orbita — блог-платформа

Учебный курсовой проект по дисциплине «Конструирование программного обеспечения» (УлГТУ, ПИбд-33, Пруидзе И. К.).

**Тема:** «Разработка веб-приложения для ведения блога с панелью управления контентом и модулем для выжимки краткой информации».

Orbita — это полнофункциональная блог-платформа: публичная лента публикаций с фильтрами и поиском, страница статьи с комментариями, лайками и закладками, подписки на авторов, панель автора с визуальным редактором (Tiptap) и загрузкой изображений, а также модуль AI-выжимки, который сжимает текст статьи до 480 символов с учётом заданных читателем критериев.

- **Репозиторий:** https://github.com/DelphyAlmond/orbita-blog
- **Релиз v1.0.0:** https://github.com/DelphyAlmond/orbita-blog/releases/tag/v1.0.0
- **CI (успешный запуск):** https://github.com/DelphyAlmond/orbita-blog/actions/runs/49647746090
- **Pull Request #1:** https://github.com/DelphyAlmond/orbita-blog/pull/1
- **Образы:** `ghcr.io/delphyalmond/orbita-backend`, `ghcr.io/delphyalmond/orbita-frontend`

Дизайн ленты воспроизведён по макету из Figma (файл «Shelter», фрейм `MainFeedPage`, node `1100:567`), остальные страницы выполнены в той же палитре: глубокий синий `#131AD3`, лаймовый `#DEFF5B`, фиолетовый `#5B68FF`.

## Стек

| Слой | Технологии |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, bcrypt, httpx |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Tiptap 3, lucide-react |
| Тесты | pytest + pytest-cov (90 тестов), Vitest + Testing Library (41 тест), Playwright (4 E2E-сценария) |
| Качество кода | Ruff, ESLint 10, Prettier, commitlint (Conventional Commits), radon |
| CI/CD | GitHub Actions (lint, tests + coverage, build, E2E, Docker, metrics, release), GHCR |
| Деплой | Docker, Docker Compose, Nginx |

## Возможности

- **Лента (Feed)** — карточки статей в стиле Figma-макета: обложка, AI-выжимка, автор, цитата, метрики (просмотры/лайки/комментарии), «музыкальная» плашка трека.
- **Категории** — 10 рубрик (`health`, `travel`, `books`, `art`, `cinema`, `animals`, `extreme`, `lifestyle`, `edu`, `games`) + «all».
- **Поиск** по заголовку, тексту и выжимке (регистронезависимый для русского языка).
- **Статья** — полный HTML-контент из редактора, автор, дата, время чтения, лайк, закладка, комментарии, подписка на автора.
- **AI-выжимка** — `POST /api/ai/summarize` и `POST /api/posts/{slug}/summary`: экстрактивный алгоритм (частота слов + позиция + критерии) офлайн или OpenAI-совместимый LLM при заданном `LLM_API_URL`; кэширование результатов в БД.
- **Аутентификация** — JWT access-токен (30 минут, хранится в памяти), refresh-токен в httpOnly-cookie с ротацией, регистрация/вход/выход, роли `author`/`reader`.
- **Панель автора** — статистика, список статей, создание/редактирование/удаление, визуальный редактор Tiptap (заголовки, списки, цитаты, ссылки, загрузка изображений), генерация выжимки по критериям.
- **Подписки** — персональная лента статей авторов, на которых подписан пользователь.
- **Профиль** — закладки, выход, переход в панель автора.
- **Темы** — светлая/тёмная, выбор сохраняется в `localStorage`.
- **Адаптивная вёрстка** — от 320 до 1920 px.

## Быстрый старт (локально)

### Backend

```bash
cd backend
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements-dev.txt   # Windows
# uv pip install --python .venv/bin/python -r requirements-dev.txt          # Linux/macOS
cp .env.example .env

.venv/Scripts/python.exe -m alembic upgrade head
.venv/Scripts/python.exe -m app.seed
.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

API: http://localhost:8000/api/health · Swagger: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173 (прокси /api и /media → :8000)
```

### Демо-доступ

| Роль | Логин | Пароль |
|---|---|---|
| Автор | `valin3story` | `orbita2026` |
| Читатель | `reader` | `orbita2026` |

### Docker Compose

```bash
docker compose up -d --build
# Frontend: http://localhost:8080 · Backend: http://localhost:8000/docs
```

## Тестирование

```bash
# Backend: 90 тестов, покрытие ~95% строк / ~81% ветвей
cd backend && .venv/Scripts/python.exe -m pytest --cov=app --cov-report=term --junitxml=junit-backend.xml

# Frontend: 41 модульный тест
cd frontend && npm run test:coverage

# E2E (Playwright): 4 сценария — лента/поиск/тема, панель автора + Tiptap + AI, читатель
cd frontend && npm run build
cd ../backend && DATABASE_URL="sqlite:///./e2e.db" MEDIA_DIR="./e2e-media" \
  .venv/Scripts/python.exe -m alembic upgrade head
cd ../frontend && ORBITA_PYTHON=../backend/.venv/Scripts/python.exe npx playwright test
```

Подробнее — [docs/TESTING.md](docs/TESTING.md).

## Метрики качества

Автоматический сбор: `python scripts/collect_metrics.py` (в CI — job `metrics`, отчёт в artifacts и GitHub Step Summary).
Собираются ≥ 5 метрик: ошибки линтеров, цикломатическая сложность, покрытие строк/ветвей, пройденные/упавшие тесты и их время, объём проекта (файлы/строки/строки кода), частота и размер коммитов.
Последний снимок — [metrics/summary.md](metrics/summary.md).

## Управление исходным кодом

- **Conventional Commits** + `commitlint` (CI и локальный hook `.githooks/commit-msg`).
- **GitHub Flow**: защищённая ветка `main`, изменения — через PR из `feature/*`/`fix/*`/`docs/*`.
- **Защита ветки main**: только PR, обязательные проверки CI, запрет force-push.
- **Релизы**: теги `v1.0.0` + GitHub Releases с артефактами (workflow `release.yml`).
- **CI**: `.github/workflows/ci.yml` — lint, тесты + coverage, сборка, E2E, Docker, метрики.
- **Публикация образов**: `deploy.yml` → GHCR (`ghcr.io/delphyalmond/orbita-backend`, `orbita-frontend`).

Подробнее — [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Структура репозитория

```
orbita_course_work/
├── backend/                 FastAPI-приложение
│   ├── app/
│   │   ├── routers/         auth, posts, users, admin, ai, media
│   │   ├── services/        summarizer, summary_service
│   │   ├── models.py        SQLAlchemy-модели
│   │   ├── schemas.py       Pydantic-схемы
│   │   ├── security.py      bcrypt + JWT
│   │   ├── seed.py          демо-данные
│   │   └── main.py
│   ├── alembic/             миграции
│   ├── tests/               90 pytest-тестов
│   └── Dockerfile
├── frontend/                React + Vite + Tailwind
│   ├── src/
│   │   ├── api/             axios-клиент с refresh-интерсептором
│   │   ├── components/      Header, FeedCard, CategoryBar, Editor, ...
│   │   ├── context/         AuthContext, ThemeContext
│   │   ├── pages/           Feed, Post, Subscriptions, Profile, Login, Register, admin/*
│   │   ├── assets/figma/    ассеты из макета Figma
│   │   └── lib/format.js
│   ├── e2e/                 Playwright-сценарии
│   ├── public/covers/       демо-обложки
│   └── Dockerfile, nginx.conf
├── design/                  исходники макета (скриншот, ассеты)
├── docs/                    архитектура, разработка, тестирование, отчёты
├── scripts/collect_metrics.py
├── metrics/                 снимок метрик качества
├── .github/workflows/       ci, commitlint, release, deploy
├── .githooks/commit-msg     локальная проверка коммитов
└── docker-compose.yml
```

## Документация

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — архитектура, модель данных, API, AI-модуль
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — ветвление, коммиты, релизы, пайплайны
- [docs/TESTING.md](docs/TESTING.md) — тестовая стратегия и отчёты
- [docs/reports/](docs/reports/) — отчёты по лабораторным работам №5–8
