# Cloudflare R2 Cloud Storage Guide

This guide explains **how Cloudflare R2 is configured** and **how it is implemented** in `noteadda-backend` for storing user avatars, note preview images, and note document files.

---

## 1. What is Cloudflare R2?

**Cloudflare R2** is an **S3-compatible object storage** service (similar to AWS S3, without egress fees).  
Because it speaks the standard S3 API, our FastAPI backend uses Python's **`boto3`** library to upload, delete, and generate URLs for files—simply pointing `boto3` at Cloudflare's endpoint URL instead of AWS.

---

## 2. How to Configure It

### Step 1: Create a Bucket & API Token in Cloudflare
1. Log in to the **Cloudflare Dashboard → R2 Object Storage**.
2. **Create a bucket** (for example, `noteadda`).
3. **Copy your Account ID** from the R2 overview page.
4. Go to **Manage R2 API Tokens → Create API Token**:
   - Give it **Object Read & Write** permission for your bucket.
   - Save the **Access Key ID** and **Secret Access Key**.
5. *(Optional for public files)* In your bucket's **Settings → Public Access**, enable the `r2.dev` subdomain (or attach a custom domain) and copy the public base URL.

### Step 2: Add Environment Variables to `.env`
Copy the R2 section from [`.env.example`](../../.env.example) into `noteadda-backend/.env`:

```env
# Cloudflare R2 Storage
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=noteadda
R2_PUBLIC_URL=https://pub-your-bucket-id.r2.dev
```

### How Config Loads These Values
In [`app/core/config.py`](../core/config.py), Pydantic `Settings` loads these variables and automatically constructs the S3 endpoint URL:

```python
@property
def r2_endpoint_url(self) -> str:
    if not self.R2_ACCOUNT_ID:
        return ""
    return f"https://{self.R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
```

> **Note:** If `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, or `R2_SECRET_ACCESS_KEY` is missing, the app still starts normally, and any upload/delete endpoint returns `503 Service Unavailable` (`"Cloudflare R2 storage credentials are not configured."`).

---

## 3. Architecture & Upload Flow

```mermaid
flowchart LR
    Client["Client (Browser / Angular)"] -->|"Multipart Upload (File)"| API["FastAPI Endpoint"]
    API -->|"1. Validate type & size"| Svc["StorageService\n(app/storage/service.py)"]
    Svc -->|"2. Build safe UUID key\ne.g. avatars/a1b2c3.png"| Svc
    Svc -->|"3. asyncio.to_thread(put_object)"| ClientR2["get_r2_client()\n(app/storage/client.py)"]
    ClientR2 -->|"S3 API (s3v4)"| R2[("Cloudflare R2 Bucket")]
    API -->|"4. Save object key"| DB[("MySQL Database")]
    API -->|"5. Return public URL\n(R2_PUBLIC_URL + key)"| Client
```

---

## 4. How It Is Developed in This Project

All storage logic lives in `app/storage/` and is split into two small, focused files:

### 1. The R2 Client — [`client.py`](client.py)
- Defines `get_r2_client()`, decorated with `@lru_cache` so the `boto3` S3 client is created once and reused across requests.
- Configures `boto3.client(...)` with:
  - `service_name="s3"`
  - `endpoint_url=settings.r2_endpoint_url`
  - `region_name="auto"` (required by Cloudflare R2)
  - `config=Config(signature_version="s3v4")`

### 2. The Storage Service — [`service.py`](service.py)
Exports a singleton `storage_service = StorageService()` with the following features:

- **File Validation & Limits:**
  - **Images** (`upload_image`): Allows `image/jpeg`, `image/png`, `image/webp`, `image/gif` up to **5 MB** (`MAX_IMAGE_SIZE_BYTES`).
  - **Documents** (`upload_file`): Allows PDF, DOC, DOCX, PPT, PPTX (`ALLOWED_DOCUMENT_TYPES`) up to **50 MB** (`MAX_DOCUMENT_SIZE_BYTES`).
  - Rejects empty (`0`-byte) files with `400 Bad Request` and oversized files with `413 Request Entity Too Large`.
- **Safe Key Generation (`_sanitize_folder` & `_build_object_key`):**
  - Blocks `..` and unsafe characters in folder paths.
  - Generates collision-free object keys using `uuid.uuid4().hex` + the file extension (e.g., `avatars/9f8c...e1.webp`).
- **Non-blocking Async Uploads (`asyncio.to_thread`):**
  - `boto3` is synchronous, so `upload_bytes()`, `delete_object()`, and `generate_presigned_url()` wrap `boto3` calls in `await asyncio.to_thread(...)` so they never block FastAPI's async event loop.
- **URL Helpers:**
  - `get_public_url(key)` combines `R2_PUBLIC_URL` + `key` (or returns `key` if `R2_PUBLIC_URL` is empty).
  - `generate_presigned_url(key, expires_in=3600)` creates temporary signed download URLs for private objects.

### 3. Where It Is Used in Modules

| Module | Folder in R2 | What It Stores |
| :--- | :--- | :--- |
| [`users/service.py`](../modules/users/service.py) | `avatars/` | User profile pictures (`upload_image`, deletes old key on replace/delete) |
| [`notes/service.py`](../modules/notes/service.py) | `notes/{note_id}/images/` | Note preview images (`upload_image`, cleans up R2 object if DB commit fails) |
| [`notes/service.py`](../modules/notes/service.py) | `notes/{note_id}/files/` | Note documents (`upload_file`, cleans up R2 object if DB commit fails) |
| `users/schemas.py`, `notes/schemas.py`, `chat/schemas.py` | — | Stores only the `key` in MySQL and computes the full public URL dynamically via `storage_service.get_public_url(...)` |
