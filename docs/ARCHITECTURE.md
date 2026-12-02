# Архитектура Orbita

## Общая схема

```
┌──────────────────────────┐        /api, /media (proxy)        ┌───────────────────────────┐
│  React SPA (Vite build)  │ ────────────────────────────────▶ │  FastAPI (uvicorn)        │
│  React Router, Tailwind  │ ◀──────────────────────────────── │  SQLAlchemy 2 + Alembic   │
│  Axios + interceptors    │        JSON, httpOnly cookie      │  JWT (access + refresh)   │
└──────────────────────────┘                                   └────────────┬──────────────┘
                                                                            │
                                           ┌────────────────────────────────┼──────────────────────┐
                                           ▼                                ▼                      ▼
                                  SQLite / PostgreSQL              media/ (uploads)      LLM API (optional)
                                  (SQLAlchemy, Alembic)            StaticFiles /media    httpx → fallback
```

- **Backend** — REST API FastAPI (`/api/**`), разбит на роутеры `auth`, `posts`, `users`, `admin`, `ai`, `media`.
- **Frontend** — SPA: публичные страницы (`/`, `/post/:slug`, `/subscriptions`, `/profile`, `/login`, `/register`) и защищённые маршруты автора (`/admin`, `/admin/new`, `/admin/edit/:id`, `/admin/summarizer`).
- **Взаимодействие** — в dev/preview Vite проксирует `/api` и `/media` на `http://127.0.0.1:8000`; в Docker это делает Nginx.

## Модель данных

| Таблица | Назначение | Ключевые поля |
|---|---|---|
| `users` | пользователи | `username` (uniq), `email` (uniq), `hashed_password`, `role` (`author`/`reader`), `bio`, `avatar_url` |
| `refresh_tokens` | активные refresh-сессии | `jti` (uniq), `user_id`, `expires_at`, `revoked` |
| `posts` | статьи | `slug` (uniq), `title`, `content_html`, `content_text`, `summary`, `cover_url`, `category`, `quote`, `quote_author`, `track_title`, `track_artist`, `status` (`draft`/`published`), `views`, `author_id`, `published_at` |
| `likes` | лайки (uniq user+post) | `user_id`, `post_id` |
| `bookmarks` | закладки (uniq user+post) | `user_id`, `post_id` |
| `comments` | комментарии | `post_id`, `user_id`, `text` |
| `subscriptions` | подписки на авторов | `subscriber_id`, `author_id` |
| `summary_cache` | кэш AI-выжимок | `text_hash`, `criteria`, `max_chars`, `summary`, `provider` |

Миграции — Alembic (`backend/alembic/versions/16e09b9fd92e_initial_schema.py`). По умолчанию используется SQLite (файл `backend/orbita.db`), PostgreSQL подключается через `DATABASE_URL`.

## API (основные эндпоинты)

### Аутентификация
| Метод | Путь | Описание |
|---|---|---|
| POST | `/api/auth/register` | регистрация читателя, выдача access + refresh cookie |
| POST | `/api/auth/login` | вход по username или email |
| POST | `/api/auth/refresh` | ротация refresh-токена, новый access |
| POST | `/api/auth/logout` | отзыв refresh-токена и очистка cookie |
| GET/PATCH | `/api/auth/me` | текущий профиль / обновление bio и avatar |

### Публичная часть
| Метод | Путь | Описание |
|---|---|---|
| GET | `/api/posts` | лента опубликованных статей; параметры `category`, `search`, `author`, `page`, `size` |
| GET | `/api/posts/{slug}` | статья + инкремент просмотров (черновик виден только автору) |
| GET | `/api/categories` | 10 категорий с количеством публикаций |
| GET/POST | `/api/posts/{slug}/comments` | список / добавление комментария (auth) |
| DELETE | `/api/comments/{id}` | удаление своего или автором статьи |
| POST | `/api/posts/{slug}/like` | переключение лайка |
| POST | `/api/posts/{slug}/bookmark` | переключение закладки |
| POST | `/api/posts/{slug}/summary` | AI-выжимка статьи с критериями (auth) |

### Автор и подписки
| Метод | Путь | Описание |
|---|---|---|
| GET/POST/PUT/DELETE | `/api/posts`, `/api/posts/{id}` | CRUD статей (author) |
| GET | `/api/admin/posts`, `/api/admin/stats` | список всех статей и статистика (author) |
| POST | `/api/media/upload` | загрузка изображения (jpeg/png/webp/gif/svg, ≤5 МБ, author) |
| POST | `/api/ai/summarize` | выжимка произвольного текста (auth) |
| GET | `/api/authors`, `/api/authors/{username}` | авторы и профиль |
| POST | `/api/authors/{username}/subscribe` | подписка/отписка |
| GET | `/api/users/me/bookmarks`, `/api/users/me/subscriptions` | закладки и персональная лента |

## Аутентификация и безопасность

- Пароли — bcrypt (`bcrypt.hashpw`), не хранятся в открытом виде.
- **Access-токен** (JWT HS256, 30 мин) хранится только в памяти фронтенда (переменная модуля), не в `localStorage`.
- **Refresh-токен** (7 дней) — в `httpOnly`, `SameSite=Lax` cookie с путём `/api/auth`; в БД хранится запись `jti` для отзыва. При каждом `/refresh` токен ротируется, старый отзывается.
- Axios-интерсептор автоматически добавляет `Authorization: Bearer …`, при 401 один раз вызывает `/auth/refresh` и повторяет запрос.
- Роли: `reader` — чтение, комментарии, лайки, закладки, подписки, AI-выжимка; `author` — дополнительно панель управления, CRUD статей, загрузка медиа. Доступ проверяется зависимостями `get_current_user` / `require_author`.
- CORS ограничен списком origin из `CORS_ORIGINS`; загрузки проверяются по MIME-типу и размеру.

## Модуль AI-выжимки

`backend/app/services/summarizer.py`:

1. **LLM-провайдер** (если задан `LLM_API_URL`): асинхронный запрос через `httpx` к OpenAI-совместимому `/chat/completions` с промптом «редактор блога Orbita», температурой 0.4 и лимитом символов.
2. **Офлайн-фолбэк** (используется по умолчанию и при ошибке провайдера): экстрактивный алгоритм — очистка HTML, разбиение на предложения, оценка каждого по частоте значимых слов (с русскими/английскими стоп-словами), позиции и совпадению с критериями пользователя; лучшие предложения возвращаются в исходном порядке, итог ограничен `max_chars` (по умолчанию 480).
3. **Кэш**: `summary_cache` по ключу `sha256(text) + criteria + max_chars`; повторный запрос помечается `cached: true`.
4. Выжимка автоматически создаётся при публикации статьи, если автор не заполнил её вручную; на странице статьи читатель может задать критерии и длину (240/480/800) и получить новую выжимку.

## Frontend-архитектура

- `src/api/client.js` — axios-инстанс, access-токен в памяти, refresh-очередь, обработчик 401.
- `src/context/AuthContext.jsx` — восстановление сессии при загрузке через `/auth/refresh`, login/register/logout.
- `src/context/ThemeContext.jsx` — тема (`localStorage: orbita-theme`, класс `dark` на `<html>`).
- `src/components/Header.jsx` — Figma-шапка с логотипом, навигацией, поиском, аватаром, переключателем темы и кнопкой обновления ленты.
- `src/components/FeedCard.jsx` — карточка статьи с обложкой, цитатой, метриками и «музыкальной» плашкой; компактный вариант для подписок и закладок.
- `src/components/Editor.jsx` — Tiptap 3 (StarterKit, Image, Placeholder) с панелью инструментов и загрузкой изображений в `/api/media/upload`.
- `src/pages/admin/*` — панель автора, редактор статьи, отдельный AI-суммаризатор.

## Дизайн

Макет Figma «Shelter», фрейм `MainFeedPage` (node `1100:567`): синяя шапка-«пузырь» с вырезом под аватар, лаймовые пилюли категорий в две колонки, карточка с фото и лаймовой панелью выжимки, фиолетовый пузырь цитаты, синий блок метрик, плашка трека. Ассеты из макета сохранены в `frontend/src/assets/figma/` (SVG/JPEG), шрифты заменены на кириллические аналоги Unbounded (дисплейный) и Onest (текстовый) из Fontsource.

Остальные страницы используют ту же палитру и типографику в упрощённом шаблоне: заголовок-дисплей, карточки со скруглением 20–30 px, синие/лаймовые акценты.
