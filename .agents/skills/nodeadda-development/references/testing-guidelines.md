# Testing & Verification Guidelines

## Current Test Setup

### Frontend (`frontend/`)
- **Test runner**: Vitest (`vitest` + `jsdom` configured via `@angular/build` / `ng test`).
- **Existing specs**: `src/app/app.spec.ts`, `src/app/core/services/theme.service.spec.ts`.
- **Run unit tests**:
  ```bash
  npm test -- --watch=false
  ```
- **Verify TypeScript & production bundle**:
  ```bash
  npm run build
  ```

### Backend (`noteadda-backend/`)
- **Current state**: No `tests/` directory or `pytest` dependency exists in `pyproject.toml` yet (though `PROJECT_CONTEXT.md` mentions `uv run pytest`).
- **Current verification options**:
  - Import & syntax check: `uv run python -m compileall app`
  - FastAPI schema & route inspection via `/docs` (`http://127.0.0.1:8000/docs`) when running `uv run fastapi dev app/main.py`
  - Alembic migration status: `uv run alembic current` / `uv run alembic check` (when MySQL is running)
- If the user asks to add backend automated tests, propose or add `pytest` + `pytest-asyncio` + `httpx` as dev dependencies (`uv add --dev ...`) rather than assuming they are already installed.

## Verification Rules

- Always run the most relevant verification command after code changes (e.g., `npm test -- --watch=false` and `npm run build` for frontend; `compileall` or tests for backend).
- Report the exact command executed, scope covered, and observed pass/fail counts.
- Never claim tests passed if they were skipped, mocked without real execution, or not run.
