# Database & Migration Guidelines

## Stack & Session Management

- **Database**: MySQL
- **Driver & ORM**: `asyncmy` + SQLAlchemy 2.0 async (`Mapped`, `mapped_column`, `DeclarativeBase`)
- **Session dependency**: `get_db()` in `app/database/session.py` yields an `AsyncSession`, commits on success, and rolls back on exception. Use `expire_on_commit=False`.

## Existing Tables & Key Conventions

| Table | PK Type | Notes |
| :--- | :--- | :--- |
| `users` | `Integer` | `id`, `email`, `username`, `hashed_password`, `full_name`, `profile_image_key`, `is_active` |
| `categories` | `BIGINT(unsigned=True)` | Self-referential `parent_id`, `slug` unique |
| `institutions` | `BIGINT(unsigned=True)` | `institution_type` enum, `country` default `'Nepal'` |
| `courses` | `BIGINT(unsigned=True)` | FK `institution_id` (`RESTRICT`), unique `(institution_id, name)` |
| `notes` | `BIGINT(unsigned=True)` | FK `seller_id` -> `users.id` (`Integer`, `RESTRICT`); FKs to `categories`, `institutions`, `courses` |
| `note_files` | `BIGINT(unsigned=True)` | FK `note_id` (`CASCADE`), `file_key` unique |
| `note_images` | `BIGINT(unsigned=True)` | FK `note_id` (`CASCADE`), `image_key` unique, `sort_order` |
| `note_reviews` | `BIGINT(unsigned=True)` | Unique `(note_id, user_id)`, `rating` 1–5 |
| `note_favorites` | `BIGINT(unsigned=True)` | Unique `(note_id, user_id)` |
| `conversations`, `conversation_members`, `messages` | `Integer` | Chat tables with composite indexes |

> **Important FK Type Rule**: `users.id` and chat tables use `Integer`, while `categories`, `institutions`, `courses`, and `notes*` use `BIGINT(unsigned=True)`. Always match the exact referenced column type on new foreign keys.

## Modeling Conventions

- Inherit `Base` and `TimestampMixin` (`created_at`, `updated_at` with `server_default=func.now()`) from `app/database/base.py`.
- For Python `enum.Enum` columns, pass `values_callable=lambda obj: [e.value for e in obj]` so MySQL stores lowercase string values.
- Use `selectinload(...)` in repositories for async eager loading of relationships; never rely on implicit lazy loading in async sessions.
- Define explicit `Index(...)`, `UniqueConstraint(...)`, and `CheckConstraint(...)` in `__table_args__`.

## Alembic Migrations

- `noteadda-backend/alembic/env.py` imports all ORM models so `--autogenerate` detects changes. Whenever adding a new model file, import it in both `alembic/env.py` and `app/main.py`.
- Commands (run from `noteadda-backend/`):
  ```bash
  uv run alembic revision --autogenerate -m "describe change"
  uv run alembic upgrade head
  ```
