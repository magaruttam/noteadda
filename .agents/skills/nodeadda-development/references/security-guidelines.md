# Security & Business Integrity Guidelines

## Authentication & Session Security

- Passwords are hashed with **Argon2id** (`pwdlib.PasswordHash.recommended()`).
- JWTs (`HS256`, `PyJWT`) are stored in an `HttpOnly` cookie (`noteadda_access_token`, `COOKIE_SAMESITE="lax"`, `COOKIE_SECURE` configurable for HTTPS/WSS) with `Authorization: Bearer` fallback.
- Never log, hardcode, or expose `SECRET_KEY`, `DATABASE_URL`, or R2 keys (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`); always read from `app.core.config.settings`.
- WebSocket `/api/v1/chat/ws` enforces `Origin` validation against `BACKEND_CORS_ORIGINS` before accepting connections.

## Authorization & Ownership

- Enforce `current_user = Depends(get_current_user)` on all protected routes and check `user.is_active`.
- Always verify resource ownership server-side (e.g., `note.seller_id == current_user.id` for note edits/deletes/uploads; conversation membership for chat messages).
- Never trust client-supplied `seller_id`, `user_id`, `price`, `original_price`, or payment/order status.

## File Upload & Storage Security

- Validate MIME types and byte sizes server-side via `StorageService`:
  - Images: `image/jpeg`, `image/png`, `image/webp`, `image/gif` (max **5 MB**).
  - Documents: PDF, DOC, DOCX, PPT, PPTX (max **50 MB**).
  - Reject empty (`0`-byte) files (`400`) and oversized files (`413`).
- Sanitize folder paths (block `..`) and generate UUID object keys (`uuid.uuid4().hex` + extension).
- For future paid-note downloads, use time-limited presigned URLs (`storage_service.generate_presigned_url`) gated by server-side purchase/ownership verification—never expose paid document keys publicly.

## Input Validation & Rate Limiting

- Rely on Pydantic v2 schemas (`Field` bounds, `model_validator`) + SQLAlchemy `CheckConstraint`s—never frontend validation alone.
- Consider rate limiting on auth (`/login`, `/register`), file uploads, and review/chat endpoints as traffic grows.
