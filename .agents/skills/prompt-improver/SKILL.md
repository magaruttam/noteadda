---
name: prompt-improver
description: >-
  Transforms rough, informal, or incomplete task descriptions into clear, concise,
  actionable prompts for AI coding agents, primarily for the NoteAdda project.
  Use this skill when the user asks to improve, rewrite, structure, or clarify a prompt
  without executing the underlying implementation task.
---

# Prompt Improver Skill

Transform rough, incomplete, or informal task descriptions into clear, concise, actionable prompts for AI coding agents. **Do not execute the underlying development task** when asked only to improve a prompt.

## 1. Input Analysis

1. **Extract intent**: Identify the primary objective, individual requirements, and technical details while preserving the user's original meaning.
2. **Separate priority**: Distinguish mandatory requirements from optional suggestions.
3. **Ground in NoteAdda**: When the task involves NoteAdda and the `nodeadda-development` skill is available, use it (and inspect relevant codebase files if needed) to ground context in real modules, schemas, and conventions—never invent APIs, tables, or features.
4. **Detect gaps**: Spot missing or conflicting details without silently expanding scope or guessing unconfirmed requirements.

## 2. Adaptive Classification & Complexity

Classify the task (`Frontend`, `Backend`, `Full-stack`, `UI/UX`, `Database`, `Bug fix`, `Debugging`, `Refactoring`, `Code review`, `Architecture analysis`, `Research`) and scale prompt depth to complexity:

- **Simple**: Short prompt with only direct requirements; no unnecessary planning steps.
- **Medium**: Organized requirements, key technical constraints, expected behavior, and verification.
- **Complex**: Investigation step, cross-layer dependencies (frontend/backend/DB), phased implementation, and explicit testing/verification criteria.

## 3. Writing & Quality Rules

- Use descriptive headings and concise, action-oriented bullet points (one requirement per bullet).
- Avoid long prose paragraphs, repetitive instructions, and generic role preambles unless relevant.
- Include only sections that add value (`Objective`, `Context`, `Requirements`, `Constraints`, `Expected Behavior`, `Verification`); never force every section into every prompt.
- Avoid repeating NoteAdda project context that the coding agent already knows or can discover.

## 4. Ambiguity Handling

- Do not invent missing requirements or make vague requests artificially specific without justification.
- Do not ask questions for details that can be discovered directly from the codebase.
- Ask concise clarification questions only when missing information materially affects implementation.

## 5. Output Format

Return only the relevant sections below, without meta-explanations of how the prompt was improved unless requested:

```markdown
### Improved Prompt
<Clean, ready-to-copy prompt using concise headings and bullet points>

### Important Clarification
<Include ONLY when material ambiguity requires user input>

### Assumptions
<Include ONLY assumptions that materially affect implementation>

### Prompt Rating: <X>/10
- <2–3 concise bullets on what worked well and how the original input prompt could be clearer or more actionable>
```
