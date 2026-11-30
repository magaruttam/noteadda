# NodeAdda Technical Architecture

## High-Level System Architecture

- **Backend (`noteadda-backend/`)**: Async FastAPI REST + WebSocket API under `/api/v1` (`app/api/router.py`).
- **Database**: MySQL accessed via SQLAlchemy 2.0 async (`asyncmy` driver) and migrated with Alembic.
- **Object Storage**: Cloudflare R2 (S3-compatible) via `boto3` wrapped in `asyncio.to_thread`.
- **Frontend (`frontend/`)**: Angular 22 standalone components with signals, lazy-loaded feature routes, Tailwind CSS v4, and Spartan UI (`@spartan-ng/brain` + local `@spartan-ng/helm` in `libs/ui/`).
- **Local Dev Proxy**: `frontend/proxy.conf.json` forwards `/api` (with `ws: true`) to `http://127.0.0.1:8000`.

## Backend Structure (`noteadda-backend/app/`)

- `main.py`: FastAPI app, lifespan (`engine.dispose()`), CORS middleware (`settings.BACKEND_CORS_ORIGINS`), `/api/v1` router mount.
- `core/`: `config.py` (`pydantic-settings` loading `.env`), `security.py` (Argon2id + PyJWT HS256), `dependencies.py` (`get_current_user`).
- `database/`: `base.py` (`Base`, `TimestampMixin`), `session.py` (`async_session_maker`, `get_db` auto-commit/rollback).
- `storage/`: `client.py` (`@lru_cache` `boto3` S3 client for R2), `service.py` (`StorageService` singleton).
- `modules/`: Feature-scoped packages (`auth`, `users`, `categories`, `institutions`, `notes`, `chat`) with `models.py`, `schemas.py`, `repository.py`, `service.py`, `router.py`.

## Authentication & Session Flow

1. Login (`POST /api/v1/auth/login/json` or `/login`) issues a signed JWT (`sub=user.id`) and sets an `HttpOnly` cookie (`noteadda_access_token`).
2. Angular's `authInterceptor` clones requests targeting `API_CONFIG.baseUrl` with `withCredentials: true`.
3. `get_current_user` accepts either `Authorization: Bearer <token>` or the `noteadda_access_token` cookie.
4. WebSocket (`/api/v1/chat/ws`) validates `Origin` against `BACKEND_CORS_ORIGINS` and authenticates via cookie or Bearer header.

## Frontend Structure (`frontend/src/app/`)

- `core/`: `api.config.ts`, `auth.interceptor.ts`, `models/`, `services/` (`AuthService`, `NotesService`, `FavoritesService`, `UsersService`, `ChatService`, `ThemeService`).
- `features/`: `marketplace/`, `seller/`, `account/`, `chat/`, `auth/`.
- `shared/`: `site-header/`, `site-footer/`.
- `libs/ui/`: Local Spartan UI Helm components (`alert`, `avatar`, `badge`, `button`, `card`, `checkbox`, `input`, `label`, `separator`, `table`, `textarea`, `tooltip`, `utils`).
