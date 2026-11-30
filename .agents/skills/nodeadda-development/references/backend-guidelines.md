# Backend Development Guidelines (`noteadda-backend/`)

## Stack & Tooling

- **Python**: `>=3.14` managed via `uv` (`uv sync`, `uv add <pkg>`, `uv run fastapi dev app/main.py`).
- **Imports**: Always use absolute imports from `app.*` (e.g., `from app.core.config import settings`).
- **API Prefix**: Mount all feature routers in `app/api/router.py` under `/api/v1`.

## Layered Module Pattern

Each module under `app/modules/<feature>/` separates responsibilities:

- `models.py`: SQLAlchemy 2.0 ORM entities (`Base`, `TimestampMixin`).
- `schemas.py`: Pydantic v2 request/response models (`ConfigDict(from_attributes=True)`). Use `@computed_field` to derive public R2 URLs from stored object keys via `storage_service.get_public_url(...)`.
- `repository.py`: Pure async SQLAlchemy queries (`select`, `selectinload`, `offset`/`limit`, `flush`). No HTTP exceptions or business rules.
- `service.py`: Business logic, ownership/relation validation, HTTP status errors (`HTTPException`), slug generation, R2 upload/cleanup orchestration.
- `router.py`: Thin FastAPI endpoints injecting `db: AsyncSession = Depends(get_db)` and `current_user: User = Depends(get_current_user)`.

## Transactions & Error Handling

- `get_db()` commits automatically after the request completes and rolls back on exception. Call `await db.flush()` in repositories when generated IDs are needed mid-request; call `await db.commit()` explicitly before broadcasting WebSocket events so connected clients see committed state.
- Raise `HTTPException` with explicit `status` constants (`400`, `401`, `403`, `404`, `413`, `503`).

## Cloudflare R2 File Storage (`app/storage/`)

- Use the singleton `storage_service` (`app/storage/service.py`) and `get_r2_client()` (`app/storage/client.py`).
- Never call `boto3` directly on the event loop; `StorageService` wraps S3 operations in `await asyncio.to_thread(...)`.
- Store only the R2 object `key` in MySQL (e.g., `avatars/<uuid>.webp`, `notes/{note_id}/images/<uuid>.png`, `notes/{note_id}/files/<uuid>.pdf`).
- If a DB commit fails after an R2 upload, delete the orphaned R2 object in cleanup.
- If R2 credentials are missing in `.env`, `storage_service` raises `503 Service Unavailable`.
