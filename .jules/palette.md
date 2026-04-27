## 2024-04-27 - Verified lint command for mono-repo
**Learning:** In this monorepo, global linting (`pnpm run lint`) may fail due to pre-existing typecheck errors in unrelated packages (like `@stepup/api`). To verify your changes, always run the targeted typecheck for the workspace you modified (e.g., `pnpm --filter @stepup/web exec tsc -p tsconfig.typecheck.json --noEmit`).
**Action:** Use workspace-specific filter commands to verify type checks on modified packages rather than full repo lints when possible.
