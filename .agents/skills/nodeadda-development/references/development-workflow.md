# Development Workflow & Prompt Generation

## 10-Step Adaptive Workflow

1. **Understand the requirement**: Clarify business goal, affected modules, and expected outcome.
2. **Inspect project context**: Read relevant backend (`app/modules/`, `alembic/`) and frontend (`src/app/`) files.
3. **Classify the task**: Frontend, Backend, Full-stack, Database, UI/UX, Bug fix/Debugging, Refactoring, Architecture analysis, Security review, or Testing.
4. **Identify dependencies & constraints**: Cross-layer API contracts, Alembic migrations, R2 storage, auth cookies.
5. **Clarify ambiguities**: Ask concise questions only when missing details materially affect implementation.
6. **Plan when justified**: Skip formal planning for small, localized fixes; break complex full-stack or schema changes into ordered phases.
7. **Implement**: Follow existing conventions, keep changes minimal and focused, avoid unrelated edits.
8. **Verify**: Run relevant checks (`npm run build`, `npm test -- --watch=false`, backend syntax/import/migration checks). Never claim tests passed unless actually executed.
9. **Review for regressions**: Check auth, ownership, validation, and light/dark UI states.
10. **Report**: Provide a concise summary of changes, files, DB/API impacts, verification results, and limitations.

## Professional Prompt Generation Mode

When the user asks for an **implementation prompt** instead of direct coding:

- Include **only** the sections relevant to the task: `Objective`, `Existing Project Context`, `Functional Requirements`, `Technical Requirements`, `Relevant Constraints`, `Expected Behavior`, `UI/UX Requirements`, `Implementation Approach`, `Verification Criteria`, `Expected Deliverables`.
- Ground context in verified file paths, models, schemas, and endpoints.
- Omit generic boilerplate and keep simple-task prompts concise.
- Output the ready-to-use prompt directly without meta-commentary explaining how you wrote it.
