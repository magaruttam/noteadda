# NodeAdda UI/UX Guidelines

## Design Philosophy

NodeAdda should feel like a modern, trustworthy educational marketplace for Nepal—focused on clarity, academic credibility, and effortless discovery/purchasing rather than generic admin dashboards or decorative clutter.

## Visual System (`frontend/src/styles.css`)

- **Typography**: `DM Sans` (`font-size: 15px` root, `line-height: 1.5`).
- **Color Tokens** (CSS custom properties, light & `[data-theme='dark']` / `.dark`):
  - Surfaces: `--bg-page`, `--bg-card`, `--bg-muted`
  - Text: `--text-primary`, `--text-secondary`, `--text-muted`
  - Brand accent: `--brand` (`#4f46e5` light / `#6366f1` dark), `--brand-hover`, `--brand-soft`
  - Borders & Status: `--border`, `--border-hover`, `--success` (`#059669`), `--warning` (`#d97706`), `--destructive`
- **Theme Support**: Preserve light/dark parity via `ThemeService` (`noteadda_theme` in `localStorage`) and CSS variables / `dark:` Tailwind variants.
- **Book Cover Presets**: Use established cover gradient classes (`.cover-indigo`, `.cover-emerald`, `.cover-blue`, `.cover-slate`, `.cover-amber`, `.cover-rose`, `.cover-violet`, `.cover-cyan`) where note covers are rendered.

## UX & Accessibility Priorities

- **Hierarchy & Pricing**: Display note title, academic context (category/institution/course/semester), page count, rating, and **NPR** price (plus `original_price` discount when applicable) clearly.
- **Responsiveness**: Support viewports from `320px` up (`min-width: 320px`).
- **Accessibility**: Preserve `:focus-visible` outlines (`2px solid var(--brand)`), semantic HTML landmarks, button/input labels, and keyboard navigation.
- **Consistency**: Inspect existing pages in `features/marketplace/`, `features/seller/`, `features/account/`, and `features/chat/` before modifying UI so established patterns stay cohesive.
