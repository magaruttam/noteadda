# NodeAdda Business Rules

## Implemented Rules

### Currency & Pricing
- Primary currency is `NPR` (`Note.currency` is `CHAR(3)`, default `"NPR"`).
- `price` is stored as non-negative integer (`BIGINT(unsigned=True)`, `>= 0`).
- `original_price` (when set) must satisfy `original_price >= price` (enforced in both SQL `CheckConstraint` and Pydantic `NoteCreate` validator).

### Note Lifecycle & Ownership
- `NoteStatus` enum values: `draft`, `pending`, `published`, `rejected`, `archived` (default `draft`).
- `pages` must be `> 0`.
- Only the note's owner (`note.seller_id == current_user.id`) may update, delete, upload/reorder/delete images, or upload/delete files on that note.
- Slugs are auto-generated from `title` if omitted and deduplicated with a random hex suffix when collisions occur.

### Reviews & Favorites
- `NoteReview`: `rating` must be `1`–`5`. Enforces one review per `(note_id, user_id)` (`uq_note_review_user`); submitting again updates the existing review and recalculates `Note.rating` and `Note.reviews_count`.
- `NoteFavorite`: Enforces one favorite per `(note_id, user_id)` (`uq_note_favorite_user`).

### Academic Taxonomy
- `Category` supports parent/child hierarchy (`parent_id` self-referential FK with `ondelete="SET NULL"`).
- `Institution` has `InstitutionType` (`university`, `college`, `school`, `other`) and defaults `country` to `"Nepal"`.
- `Course` belongs to an `Institution` (`uq_course_institution_name`, `ondelete="RESTRICT"`).

### Chat
- `ConversationType`: `private` (deduplicated via `direct_key`) and `group`.
- `MemberRole`: `admin`, `member`.
- `MessageType`: `text`, `image`, `file`. Only conversation members can read, send, or mark messages read.

## Planned / Unimplemented Rules (Do Not Invent)

- **Orders & Payments**: No order, cart, checkout, or payment gateway (e.g., eSewa, Khalti) models or endpoints exist yet. Never invent gateway callbacks, fee percentages, or settlement rules without user specification.
- **Seller Payouts & Earnings**: No wallet, ledger, or payout tables exist yet.
- **Admin Moderation**: No admin role or moderation endpoints exist yet beyond `NoteStatus` and `rejection_reason` columns.
- **Notifications**: No notification model or delivery service exists yet.
