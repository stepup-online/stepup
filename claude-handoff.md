# Claude Handoff

You are helping on the `StepUp` monorepo at:

`C:\Users\HP\Downloads\attodev`

## Current goal

Finish `StepUp Tables` backend-first so the module can be marked complete against this repo's explicit gap list.

## What is already in place

- table CRUD
- rows CRUD
- view presets
- filters and sorting
- table report
- readiness
- ops queue
- CSV import
- JSON/CSV export
- duplicate/delete for tables and rows
- selected-row editing in the workspace

## Remaining `Tables` gaps to close

- forms
- generated APIs
- stronger field types
- calculated fields
- automation depth

## Current implementation direction

The local Codex agent is actively implementing:

- `Table.configJson`
- `Table.publicFormToken`
- `Table.generatedApiToken`
- typed field normalization for:
  - `text`
  - `number`
  - `boolean`
  - `date`
  - `email`
  - `url`
  - `select`
  - `multiselect`
  - `relation`
  - `formula`
- public form routes
- generated API manifest and token-based access routes
- table automation suggestions
- targeted tests

## Important constraints

- Another agent is already editing the repo. Do not assume the worktree is static.
- Do not revert any existing changes.
- Prefer read-only analysis unless explicitly asked to edit.
- Focus on backend contracts and edge cases, not UI polish.

## Files to inspect first

- `apps/api/src/modules/tables/tables.service.ts`
- `apps/api/src/modules/tables/tables.schema.ts`
- `apps/api/src/modules/tables/tables.router.ts`
- `apps/web/app/workspace/tables/page.tsx`
- `apps/api/prisma/schema.prisma`
- `memory.md`
- `TODO.md`
- `secondagentwork.md`

## What I want from Claude

Return a concise engineering report with:

1. Missing `Tables` backend concerns after the current implementation direction
2. Security and validation risks for public form and generated API tokens
3. Type-system and formula/calculated-field edge cases
4. The minimum contract shape you would keep stable for later UI integration
5. The best next app after `Tables` if the module closes cleanly
6. Exact file paths inspected

## Expected output style

- concise
- technical
- evidence-based
- no filler
