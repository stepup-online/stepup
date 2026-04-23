#!/usr/bin/env bash
set -euo pipefail

# StepUp Health Check
# Usage: ./scripts/health-check.sh [api_url] [web_url]
# Defaults: api_url=http://localhost:4000/web_url=http://localhost:3000

API_URL="${1:-http://localhost:4000}"
WEB_URL="${2:-http://localhost:3000}"
TIMEOUT_SECONDS=10

echo "[health-check] Checking API at ${API_URL}..."
API_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time "${TIMEOUT_SECONDS}" "${API_URL}/health" || true)
if [ "${API_STATUS}" = "200" ]; then
  echo "[health-check] API OK (200)"
else
  echo "[health-check] API UNHEALTHY (status: ${API_STATUS})"
fi

echo "[health-check] Checking Web at ${WEB_URL}..."
WEB_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time "${TIMEOUT_SECONDS}" "${WEB_URL}" || true)
if [ "${WEB_STATUS}" = "200" ] || [ "${WEB_STATUS}" = "307" ] || [ "${WEB_STATUS}" = "308" ]; then
  echo "[health-check] Web OK (${WEB_STATUS})"
else
  echo "[health-check] Web UNHEALTHY (status: ${WEB_STATUS})"
fi

echo "[health-check] Checking Redis (if REDIS_URL is set)..."
if [ -n "${REDIS_URL:-}" ]; then
  REDIS_HOST=$(echo "${REDIS_URL}" | sed -E 's|redis://||' | cut -d':' -f1 | cut -d'/' -f1)
  REDIS_PORT=$(echo "${REDIS_URL}" | sed -E 's|redis://||' | cut -d':' -f2 | cut -d'/' -f1)
  REDIS_HOST="${REDIS_HOST:-localhost}"
  REDIS_PORT="${REDIS_PORT:-6379}"
  if timeout 5 bash -c "</dev/tcp/${REDIS_HOST}/${REDIS_PORT}" 2>/dev/null; then
    echo "[health-check] Redis OK"
  else
    echo "[health-check] Redis UNREACHABLE"
  fi
else
  echo "[health-check] Redis check skipped (REDIS_URL not set)"
fi

echo "[health-check] Done."
