# Управление исходным кодом и CI/CD

## Стратегия ветвления — GitHub Flow

- `main` — защищённая основная ветка; в неё попадают только изменения через Pull Request.
- Рабочие ветки создаются от `main` и называются по типу изменения: `feature/<краткое-имя>`, `fix/<...>`, `docs/<...>`, `chore/<...>`, `test/<...>`, `ci/<...>`.
- После ревью/зелёного CI ветка сливается в `main` (squash или merge commit), ветка удаляется.
- Релизы — теги `vX.Y.Z` на коммите `main`.

## Фиксация изменений — Conventional Commits

Формат: `<type>(<scope>): <subject>`

Типы: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

Примеры:

```
feat(api): add AI summary endpoint with criteria and caching
fix(frontend): keep access token in memory after refresh rotation
test(backend): cover auth refresh token revocation
docs(readme): describe local setup and demo accounts
ci(workflows): add quality metrics job with ≥5 metrics
chore(release): v1.0.0
```

Проверка сообщений:

- **локально** — hook `.githooks/commit-msg` вызывает `commitlint`:
  ```bash
  git config core.hooksPath .githooks
  ```
- **в CI** — workflow `.github/workflows/commitlint.yml` проверяет все коммиты PR через `commitlint --from <base> --to <head>`.
- Конфигурация — `frontend/commitlint.config.mjs` (`@commitlint/config-conventional`, лимит заголовка 100 символов).

## Слияние и защита ветки `main`

В настройках репозитория (Settings → Branches → `main`) включено:

- Require a pull request before merging (прямые пуши в `main` запрещены);
- Require status checks to pass before merging: `Backend · lint & format`, `Backend · tests & coverage`, `Frontend · lint & format`, `Frontend · unit tests & coverage`, `Frontend · production build`, `E2E · Playwright scenarios`, `Quality metrics (≥ 5)`;
- Require conversation resolution before merging;
- Block force pushes;
- Restrict deletions.

## Статический анализ и форматирование

| Инструмент | Область | Команда |
|---|---|---|
| Ruff (lint + format) | `backend/app`, `backend/tests` | `ruff check app tests`, `ruff format --check app tests` |
| Radon (сложность) | `backend/app` | `python -m radon cc app -s -a` |
| ESLint 10 (flat config) | `frontend/src`, `frontend/e2e` | `npm run lint` |
| Prettier | `frontend` | `npm run format` |

## Пайплайны GitHub Actions

### `.github/workflows/ci.yml` (push в `main` и каждый PR)

| Job | Что делает |
|---|---|
| `backend-lint` | Ruff check + format check, выгрузка JSON-отчёта |
| `backend-test` | `pytest` с покрытием ≥85%, JUnit-XML, отчёт в Step Summary |
| `frontend-lint` | ESLint + Prettier check, ESLint JSON-отчёт |
| `frontend-test` | Vitest + v8 coverage + JUnit-XML |
| `frontend-build` | `vite build`, артефакт `frontend-dist` |
| `e2e` | Playwright: миграции+seed тестовой БД, сборка, 4 сценария, HTML+JUnit отчёт |
| `docker` | Сборка образов backend/frontend, smoke-test контейнера backend (`/api/health`) |
| `metrics` | Загружает отчёты, запускает `scripts/collect_metrics.py`, публикует `metrics/summary.md` в Step Summary и артефакт `quality-metrics` |

### `.github/workflows/commitlint.yml`
Проверка сообщений коммитов PR на соответствие Conventional Commits.

### `.github/workflows/release.yml` (push тега `v*.*.*`)
Собирает frontend, пакует `dist` и архив исходников, создаёт GitHub Release с автоматическими release notes и вложениями.

### `.github/workflows/deploy.yml` (push в `main`, ручной запуск)
Собирает и публикует Docker-образы в GitHub Container Registry: `ghcr.io/<owner>/orbita-backend`, `ghcr.io/<owner>/orbita-frontend` (теги `latest` и SHA). Развёртывание в тестовой среде — `docker compose up -d --build` (см. корневой `docker-compose.yml`).

## Релизы

1. Обновить версию (при необходимости) и changelog.
2. Создать тег: `git tag -a v1.0.0 -m "release: v1.0.0" && git push origin v1.0.0`.
3. Workflow `release.yml` публикует GitHub Release и артефакты.
4. Тег `v1.0.0` описывает релиз курсового проекта.

## Метрики качества (≥ 5)

`scripts/collect_metrics.py` собирает из реальных отчётов:

1. Количество ошибок/предупреждений линтеров (ruff + eslint).
2. Цикломатическая сложность (radon): средняя и максимальная.
3. Покрытие кода тестами: строки и ветви (coverage.py XML + vitest json-summary).
4. Количество пройденных/упавших тестов (JUnit XML: backend + frontend + E2E).
5. Время выполнения тестов.
6. Объём проекта: файлы / строки / строки кода.
7. Git-метрики: число коммитов, частота по неделям, средний размер коммита.
8. Количество файлов сборки frontend.

Результат: `metrics/metrics.json`, `metrics/summary.md`; в CI — артефакт `quality-metrics` (хранение 90 дней) и таблица в Summary каждого запуска.
