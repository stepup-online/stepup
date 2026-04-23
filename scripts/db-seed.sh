#!/usr/bin/env bash
set -euo pipefail

# StepUp Database Seed Script
# Usage: ./scripts/db-seed.sh [dev|prod]
# Seeds base tenant roles, permissions, and a default admin tenant.

ENVIRONMENT="${1:-dev}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

echo "[db-seed] Environment: ${ENVIRONMENT}"
echo "[db-seed] Repo root: ${REPO_ROOT}"

if [ "${ENVIRONMENT}" = "prod" ]; then
  export NODE_ENV=production
  ENV_FILE="${REPO_ROOT}/deploy/stepup.prod.env"
  if [ ! -f "${ENV_FILE}" ]; then
    echo "[db-seed] ERROR: Production env file not found: ${ENV_FILE}"
    exit 1
  fi
  set -a
  # shellcheck source=/dev/null
  . "${ENV_FILE}"
  set +a
else
  export NODE_ENV=development
  ENV_FILE="${REPO_ROOT}/apps/api/.env"
  if [ -f "${ENV_FILE}" ]; then
    set -a
    # shellcheck source=/dev/null
    . "${ENV_FILE}"
    set +a
  fi
fi

cd "${REPO_ROOT}/apps/api"

# Ensure Prisma client is generated
echo "[db-seed] Generating Prisma client..."
pnpm prisma:generate

# Push schema if not already present (safe for dev; prefer migrations in prod)
if [ "${ENVIRONMENT}" = "dev" ]; then
  echo "[db-seed] Pushing schema to database..."
  pnpm prisma:push
else
  echo "[db-seed] Production mode: skipping prisma:push. Run migrations manually if using Postgres."
fi

# Seed script execution via tsx if available
if [ -f "src/scripts/seed.ts" ]; then
  echo "[db-seed] Running seed script..."
  npx tsx src/scripts/seed.ts
else
  echo "[db-seed] No src/scripts/seed.ts found. Skipping application seed."
  echo "[db-seed] Ensure you create an admin tenant and roles via the API or admin console."
fi

echo "[db-seed] Done."
