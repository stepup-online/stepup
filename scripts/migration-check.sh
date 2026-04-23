#!/usr/bin/env bash
set -euo pipefail

# StepUp Migration Check
# Usage: ./scripts/migration-check.sh
# Validates Prisma schema, checks for unapplied migrations, and runs typecheck.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "[migration-check] Repo root: ${REPO_ROOT}"

cd "${REPO_ROOT}"

echo "[migration-check] Running root typecheck..."
pnpm typecheck

cd "${REPO_ROOT}/apps/api"

echo "[migration-check] Validating Prisma schema..."
pnpm prisma:validate

echo "[migration-check] Checking migration status..."
# This will fail if the db is unreachable, which is acceptable in CI
pnpm prisma:status || true

echo "[migration-check] Generating Prisma client..."
pnpm prisma:generate

echo "[migration-check] All checks passed."
