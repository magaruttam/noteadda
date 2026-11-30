---
name: nodeadda-development
description: >-
  Project-specific development, architecture, and prompt-generation guide for NoteAdda
  (FastAPI + MySQL + Cloudflare R2 backend and Angular 22 + Tailwind CSS v4 + Spartan UI frontend).
  Use this skill when analyzing requirements, generating implementation prompts, planning features,
  writing or debugging code, reviewing security, or writing tests in the NoteAdda workspace.
---

# NodeAdda Development Skill

Use this skill for all engineering, architecture, UI/UX, debugging, and prompt-generation tasks in the **NoteAdda** monorepo (`noteadda-backend/` and `frontend/`).

## Core Principles

1. **Ground every decision in actual code**: Verify files, models, schemas, endpoints, and components before proposing or writing changes. Distinguish implemented modules from planned domain concepts.
2. **Never invent contracts or business rules**: Do not fabricate database columns, API endpoints, payment gateway flows, or financial rules.
3. **Preserve existing architecture**: Keep FastAPI modular (`router -> service -> repository`), SQLAlchemy 2.0 async, Angular 22 standalone/signals, Tailwind CSS v4, and Spartan UI (`@spartan-ng/helm/*`) conventions.
4. **Right-size the process**: Keep simple tasks direct and lightweight; plan multi-layer changes clearly before editing.

## Adaptive Workflow

1. **Understand the requirement**: Identify the business goal, target modules, and frontend/backend/DB dependencies. Ask concise clarification questions only when ambiguity materially affects implementation.
2. **Inspect relevant context**: Read only the relevant files in `noteadda-backend/app/` and `frontend/src/app/` before designing or editing.
3. **Classify the task**:
   - *Frontend* / *Backend* / *Full-stack* / *Database*
   - *UI/UX improvement* / *Bug fix & Debugging* / *Refactoring*
   - *Architecture analysis* / *Security review* / *Testing*
4. **Choose execution mode**:
   - **Prompt generation** (when requested): Produce a ready-to-use implementation prompt using only relevant sections (Objective, Existing Context, Functional/Technical Requirements, Constraints, Expected Behavior, UI/UX, Verification, Deliverables).
   - **Direct implementation** (when requested): Plan if complex, implement minimal maintainable changes, handle edge cases/validation, and verify with real commands/tests.
5. **Report concisely**: Summarize what changed, files touched, DB/API impacts, verification run (only report tests as passing if actually executed), and any limitations.
6. **Rate & improve the user's prompt**: At the end of every response, include a **Prompt Rating** (1–10) and 2–3 concise bullets on how the input prompt could be clearer or more actionable.

## Reference Documentation

Load only the reference files relevant to the current task:

- **Domain & Scope**: [Project Overview](./references/project-overview.md) | [Business Rules](./references/business-rules.md)
- **System Design**: [Architecture](./references/architecture.md) | [Database Guidelines](./references/database-guidelines.md)
- **Implementation**: [Backend Guidelines](./references/backend-guidelines.md) | [Frontend Guidelines](./references/frontend-guidelines.md) | [UI/UX Guidelines](./references/ui-ux-guidelines.md)
- **Process & Quality**: [Development Workflow](./references/development-workflow.md) | [Security Guidelines](./references/security-guidelines.md) | [Testing Guidelines](./references/testing-guidelines.md)
