# Second Agent Work Split

## Purpose

This file splits the remaining StepUp work into two parallel lanes so a second agent can work independently while the main agent continues implementation.

## Shared Constraints

- Treat `Tables` as owned by another agent unless explicitly reassigned.
- Do not rewrite tracker files unless the assigned work is actually verified.
- Keep changes backend-first: schema, service, router, tests, then workspace contract.
- Do not mark any app complete unless its explicit module-gap list is actually closed.

## Workstream A: Codex Implementation Lane

Goal: continue closing apps one by one, backend-first, and keep the repo stable for later UI integration.

Suggested next targets after `Tables`:

1. `Writer`
2. `GST`
3. `Sites`
4. `Build`
5. `Studio`

Implementation checklist:

- inspect the target module service, schema, router, and workspace page
- identify only the explicit remaining gaps for that app
- close those gaps with minimal, stable API changes
- add or extend targeted tests
- update `memory.md` and `TODO.md` only after verification

## Workstream B: Claude Analysis Lane

Goal: analyze the best next app after `Tables` using a backend-first lens and return a short decision memo.

Claude should inspect:

- `memory.md`
- `TODO.md`
- the target module directories for the strongest remaining candidates
- the workspace pages for those candidates

Claude should report:

- the single best next app candidate after `Tables`
- why it is bounded
- why it is high leverage
- the likely remaining gaps
- exact file paths inspected

Recommended candidate set for analysis:

- `Writer`
- `GST`
- `Sites`
- `Build`
- `Studio`

## External Development Agent Brief

Use this exact brief for a separate development-focused agent:

You are working in the StepUp monorepo at:
`C:\Users\HP\Downloads\attodev`

Goal:
Prepare the repo for incoming UI packs and integrate finished screens without changing business logic unnecessarily.

Current rules:
- Do not revert existing changes.
- Another agent is actively implementing backend-first app completion work.
- Read the following files first:
  - `C:\Users\HP\Downloads\attodev\screen-checklist.md`
  - `C:\Users\HP\Downloads\attodev\memory.md`
  - `C:\Users\HP\Downloads\attodev\TODO.md`
  - `C:\Users\HP\Downloads\attodev\secondagentwork.md`
  - `C:\Users\HP\Downloads\attodev\remaingscreens-prompt.md`

Primary tasks:
1. Audit the current web app route structure and identify the exact page files that should receive incoming UI.
2. Build a route-to-screen mapping document from current app routes to target UI screen names.
3. For routes that do not exist yet but are required by `screen-checklist.md`, create a gap report with:
   - route path
   - expected page purpose
   - likely data dependencies
   - target app/module
4. Identify shared UI primitives that should be reused during integration:
   - layout shells
   - metric cards
   - list/detail panels
   - form sections
   - status badges
   - tab/header patterns
5. Do not redesign the backend.
6. Do not implement business logic unless required for route plumbing.
7. If safe, add lightweight page placeholders only where missing routes would block later UI integration.

Deliverables:
- one concise mapping doc
- one concise gap doc
- optional lightweight route placeholders if clearly useful

Validation:
- web typecheck must pass
- no unrelated file churn

## Handoff Rule

- If the analysis lane finds a better candidate than the implementation lane chose, prefer the more bounded backend-first app.
- If two candidates look close, prefer the one with the narrower explicit gap list and the clearer path to tests.
