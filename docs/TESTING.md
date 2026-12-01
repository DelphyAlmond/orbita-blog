# Тестирование и отчёты

## Пирамида тестов

| Уровень | Инструмент | Где | Количество |
|---|---|---|---|
| Модульные + интеграционные (backend) | pytest, TestClient, pytest-cov | `backend/tests/` | 90 |
| Модульные/компонентные (frontend) | Vitest, Testing Library, jsdom | `frontend/src/**/*.test.{js,jsx}` | 41 |
| Автоматизированные сценарии пользователя (E2E) | Playwright (Chromium) | `frontend/e2e/orbita.spec.js` | 4 сценария |

## Backend (pytest)

```bash
cd backend
.venv/Scripts/python.exe -m pytest --cov=app --cov-report=term-missing \
    --cov-report=xml --cov-fail-under=85 --junitxml=junit-backend.xml
```

Покрытие: **строки ~95.6%, ветви ~81.5%** (порог CI — 85% строк).

Покрываемые области:
- `tests/test_auth.py` — регистрация, вход по логину/email, refresh-ротация, отзыв при logout, профиль, ошибки 401/409/422.
- `tests/test_posts.py` — лента, фильтры по категории/автору, поиск (включая кириллицу), пагинация, просмотры, черновики, категории, флаги liked/bookmarked.
- `tests/test_interactions.py` — лайки, закладки, комментарии (создание/удаление/права), подписки и персональная лента.
- `tests/test_admin.py` — CRUD статей, авто-slug, авто-выжимка, валидация, права, статистика, загрузка изображений.
- `tests/test_ai.py` — эндпоинты выжимки, кэширование, критерии, LLM-провайдер и фолбэк.
- `tests/test_summarizer.py`, `tests/test_slug.py` — модульные тесты алгоритма и транслитерации.

## Frontend (Vitest + Testing Library)

```bash
cd frontend
npm run test:coverage
```

Покрытие: **строки ~52.8%, ветви ~51.7%** (порог CI — lines 45 / branches 40 / statements 42 / functions 30).

Тесты: `format.test.js` (утилиты), `CategoryBar`, `FeedCard`, `ProtectedRoute`, `ThemeContext`, `AuthContext`-интеграция через ProtectedRoute, `FeedPage`, `LoginPage`, `PostPage`, `SummarizerPage`, `api/client` (Bearer-заголовок и refresh-ретрай при 401).

## E2E (Playwright)

Конфигурация — `frontend/playwright.config.js`: поднимает backend (`uvicorn` на :8000 с отдельной БД `e2e.db`) и `vite preview` (:4173), viewport 1440×1024.

Сценарии:
1. **Гость**: лента, фильтр категории, поиск, переход к статье, тёмная тема с сохранением после перезагрузки.
2. **404**: неизвестный маршрут.
3. **Автор**: вход → панель → новая статья в Tiptap (текст, H2, генерация AI-выжимки) → публикация → статья в ленте и на странице → страница AI-суммаризатора.
4. **Читатель**: регистрация → лайк → закладка → комментарий → подписка → профиль → подписки → выход.

Запуск локально:

```bash
cd backend
rm -f e2e.db && DATABASE_URL="sqlite:///./e2e.db" MEDIA_DIR="./e2e-media" \
  .venv/Scripts/python.exe -m alembic upgrade head
DATABASE_URL="sqlite:///./e2e.db" MEDIA_DIR="./e2e-media" \
  .venv/Scripts/python.exe -m app.seed
cd ../frontend
npm run build
ORBITA_PYTHON=../backend/.venv/Scripts/python.exe npx playwright test
```

## Автоматические отчёты

- **JUnit XML**: `backend/junit-backend.xml`, `frontend/junit-frontend.xml`, `frontend/junit-e2e.xml` — загружаются как артефакты CI (`backend-reports`, `frontend-reports`, `e2e-reports`).
- **Покрытие**: `backend/coverage.xml` + term-таблица, `frontend/coverage/` (html, lcov, json-summary).
- **Playwright HTML-отчёт**: `frontend/playwright-report/` (артефакт `e2e-reports`).
- **GitHub Step Summary**: количество и статус backend-тестов, сводная таблица метрик качества.
- **Метрики**: `metrics/metrics.json`, `metrics/summary.md` (артефакт `quality-metrics`).

## Ручная проверка

`python -m app.seed` создаёт автора `valin3story` и читателя `reader` (пароль `orbita2026`), 6 опубликованных статей в разных категориях, лайки, закладки, комментарии и подписку.
