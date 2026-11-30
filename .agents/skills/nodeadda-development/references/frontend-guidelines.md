# Frontend Development Guidelines (`frontend/`)

## Stack & Architecture

- **Angular 22**: Standalone components, signals (`signal`, `computed`), `@angular/router` lazy `loadComponent` / `loadChildren`, `provideHttpClient(withInterceptors([authInterceptor]))`.
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`), `@spartan-ng/brain`, local Spartan UI Helm components in `libs/ui/` (`@spartan-ng/helm/*` aliases in `tsconfig.json`), `@ng-icons/lucide`.
- **Commands** (run from `frontend/`): `npm start` (`ng serve` with `proxy.conf.json`), `npm run build`, `npm test -- --watch=false`.

## Conventions

- **API & Auth**: All HTTP calls go through `core/services/*` using `API_CONFIG.baseUrl`. `authInterceptor` attaches `withCredentials: true` for cookie-based auth; do not manually store JWTs in `localStorage`.
- **State**: Prefer Angular signals (`signal()`, `computed()`) in services and components for reactive UI state; use RxJS (`Observable`, `Subject`) for HTTP streams and WebSocket `events$` (`ChatService`). Unsubscribe or clean up WebSocket connections on component destroy.
- **UI Components**: Reuse existing Spartan UI components (`@spartan-ng/helm/button`, `card`, `badge`, `input`, `label`, `table`, `avatar`, `alert`, `separator`, `checkbox`, `textarea`, `tooltip`) before building custom primitives.
- **Types**: Keep TypeScript strict (`noImplicitOverride`, `noImplicitReturns`, `strictInjectionParameters`, `strictInputAccessModifiers`). Define request/response interfaces in `core/models/` or feature `*.models.ts`.
- **States & Forms**: Every data view must handle loading, empty, and error states cleanly. Validate forms client-side for UX, knowing the backend enforces authoritative validation.
