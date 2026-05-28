# Claude Handoff Report

## 1. Missing `Tables` backend concerns
- **Automation engine implementation:** The codebase defines automation configurations (e.g. `automation.enabled`, `staleAfterDays`) in `updateTableConfigSchema` but `tables.service.ts` lacks any worker or cron jobs executing logic to identify or act upon stale data. The `automation guidance` UI suggestions may exist, but backend automation execution depth is missing.
- **Tenant Isolation for Public URLs:** The public endpoints (`/api/v1/tables/public/:token/...` and `/form/:token/...`) lookup rows by token. Token leaks across environments could be an issue, though `table.tenantId` guarantees rows are isolated when they are created.

## 2. Security and validation risks
- **Timing attacks:** Token verification relies on SQL queries returning records. While `db.table.findFirst({ where: { publicFormToken: token } })` parameterized queries protect against SQL injection, typical crypto standards recommend constant-time comparisons using `crypto.timingSafeEqual` after retrieving by ID, or checking hashes instead of plaintext tokens.
- **Missing Token Hashing:** `publicFormToken` and `generatedApiToken` are stored in plain text in the DB. Given their authorization scope (ability to read/create data publicly), they should be treated like passwords and hashed (e.g. using SHA-256 or bcrypt), with only the hash stored.

## 3. Type-system and formula/calculated-field edge cases
- **Formula expression safety:** `computeFormulaValue` currently relies on basic template replacement and basic sum operation `split("+")`. It does not support subtraction, multiplication, or complex mathematical precedence.
- **Type casting errors:** `computeFormulaValue` does not gracefully handle cases where a template variable interpolates as `NaN` or `undefined`, potentially returning string `NaN` values that downstream APIs won't expect.
- **Number validation:** `normalizeTypedValue` validates `Number.isFinite`, but allows JS precision loss for very large numbers or BigInts if not constrained.

## 4. Minimum contract shape to keep stable
- **Schema & DTOs:**
  - `TableField` with `key`, `type`, `isRequired`, `options`.
  - `UpdateTableConfigInput` containing `publicForm`, `generatedApi`, `automation`, `presets`.
  - `CreateTableRowInput` and `UpdateTableRowInput` where `data` is heavily strictly validated `Record<string, unknown>`.
- **API Endpoints:**
  - `GET /api/v1/tables/form/:token`
  - `POST /api/v1/tables/form/:token/submit`
  - `GET /api/v1/tables/public/:token/rows`
  - `POST /api/v1/tables/public/:token/rows`

## 5. Best next app after `Tables`
Based on `memory.md`, **Sites** is the best next app because "Build -> Sites sync already exists and the remaining work clusters into one coherent CMS/runtime lane."

## 6. Exact file paths inspected
- `apps/api/src/modules/tables/tables.service.ts`
- `apps/api/src/modules/tables/tables.schema.ts`
- `apps/api/src/modules/tables/tables.router.ts`
- `apps/web/app/workspace/tables/page.tsx`
- `apps/api/prisma/schema.prisma`
- `memory.md`
- `TODO.md`
- `claude-handoff.md`
