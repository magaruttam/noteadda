# NodeAdda Project Overview

**NoteAdda** is an educational digital marketplace focused on Nepal, enabling students, teachers, and toppers to publish, sell, and buy academic resources priced in **NPR** (Nepalese Rupees).

## Target Audience

- School students and +2 / NEB students
- Bachelor's and Master's students
- Entrance preparation and Lok Sewa / competitive exam candidates
- Teachers and educational content creators

## Supported Resource Types

Study notes, PDF/DOC/DOCX/PPT/PPTX documents, solved past papers, handwritten notes, semester guides, and entrance/competitive exam materials.

## Workspace Layout

```text
noteadda/
├── noteadda-backend/   # Python 3.14+ FastAPI backend (uv)
├── frontend/           # Angular 22 + Tailwind CSS v4 + Spartan UI frontend (npm)
└── README.md           # Workspace overview & quickstart
```

## Implemented vs. Planned Domain Modules

| Domain Concept | Current Status | Actual Location |
| :--- | :--- | :--- |
| User accounts & auth | Implemented | `app/modules/auth/`, `app/modules/users/`, `frontend/src/app/features/auth/`, `account/` |
| Categories | Implemented | `app/modules/categories/` (list endpoint + self-referential model) |
| Institutions & courses | Models only | `app/modules/institutions/models.py` (no dedicated API router yet) |
| Notes, files, images, favorites | Implemented | `app/modules/notes/`, `app/storage/`, `features/marketplace/`, `features/seller/` |
| Ratings & reviews | Implemented | `NoteReview` in `app/modules/notes/` (`GET/POST /notes/{id}/reviews`) |
| Conversations & messaging | Implemented | `app/modules/chat/` (REST + WebSocket `/api/v1/chat/ws`), `features/chat/` |
| Seller profiles & payouts | Planned | Seller uses `User` fields (`seller_id` on `Note`); no payout/earnings tables yet |
| Moderation workflow | Partial | `NoteStatus` enum includes `draft`, `pending`, `published`, `rejected`, `archived` |
| Orders & payment processing | Planned | Not yet implemented; no payment gateway integrated |
| Notifications | Planned | Not yet implemented |

## Known Documentation Discrepancies

- `noteadda-backend/PROJECT_CONTEXT.md` references `noteadda_backend.*` imports and a `crud/` directory; the actual codebase uses `app.*` imports and `repository.py` / `service.py` inside `app/modules/<feature>/`.
- `noteadda-backend/app/modules/chat/WEBSOCKET_README.md` mentions PostgreSQL in diagrams; the actual database is **MySQL** (`mysql+asyncmy`).
