# StepUp

StepUp is a greenfield Business OS monorepo. This foundation commit bootstraps:

- A workspace layout for `apps/*` and `packages/*`
- A shared app registry that encodes the 78-app product surface
- A Fastify API shell
- A Next.js dashboard shell
- Secure runtime defaults for API and web delivery

Primary public domain: `stepup-online.net`
Reserved aliases: `stepup-online.info`, `stepup-online.store`, `stepup-online.xyz`, `stepup-online.shop`

## Setup

### Prerequisites

- Node.js 22+
- pnpm 10.28.1+ (Corepack enabled)
- Docker and Docker Compose (for local infrastructure)

### Install

```bash
# Clone the repository
git clone <repo-url> stepup
cd stepup

# Enable corepack and install dependencies
corepack enable
pnpm install
```

### Local Development

```bash
# Start all apps in dev mode (web, api, worker via Turbo)
pnpm dev

# Or start individually:
cd apps/api && pnpm dev     # API on :4000
cd apps/web && pnpm dev     # Web on :3000
cd apps/worker && pnpm dev  # Worker process
```

### Environment

Copy the root example and fill in secrets:

```bash
cp .env.example .env
```

For API-local Prisma workflow:

```bash
cd apps/api
cp .env.example .env
pnpm prisma:doctor
pnpm prisma:bootstrap
pnpm prisma:backup
```

Note: `prisma:bootstrap` now validates env resolution and materialization steps from `apps/api/.env`. If `db push` still fails on this machine, the script will stop with a clearer schema-engine message instead of failing silently.

### Docker Compose (Local Infrastructure)

```bash
# Bring up Postgres, Redis, and MinIO for full local parity
docker compose -f docker-compose.prod.yml up -d postgres redis minio
```

## Architecture Overview

```
stepup/
├── apps/
│   ├── api/          # Fastify HTTP API (Prisma, BullMQ, Socket.IO)
│   ├── web/          # Next.js 15 App Router frontend
│   ├── worker/       # BullMQ background job worker (ESM)
│   └── android/      # Android native app
├── packages/
│   ├── app-registry/ # 78-app catalog + Build runtime registry
│   ├── types/        # Shared TypeScript types
│   ├── i18n/         # Shared internationalization
│   └── ui/           # Shared UI primitives
├── deploy/           # Production configs (nginx, systemd, env templates)
├── scripts/          # Automation scripts (db-seed, health-check, migration-check)
└── docs/             # Product specs and deployment guides
```

### Technology Stack

- **API**: Fastify, Prisma ORM, Zod, Socket.IO, BullMQ, MinIO SDK
- **Web**: Next.js 15, React 19, Tailwind CSS v4, Framer Motion, Spline
- **Worker**: BullMQ, ioredis, Puppeteer, ExcelJS
- **Database**: SQLite (dev), Postgres (production)
- **Cache/Queue**: Redis 7
- **Storage**: MinIO (S3-compatible)
- **AI**: Ollama (optional local inference)

## Production Deployment

### Docker Compose (Recommended)

```bash
cp deploy/stepup.prod.env.example deploy/stepup.prod.env
# Edit deploy/stepup.prod.env with real secrets and domains

docker compose -f docker-compose.prod.yml --env-file deploy/stepup.prod.env up -d --build
```

Optional AI profile:

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/stepup.prod.env --profile ai up -d --build
```

### Systemd (Bare Metal / VPS)

1. Build the project: `pnpm build`
2. Copy systemd unit files from `deploy/*.service` to `/etc/systemd/system/`
3. Enable and start services:

```bash
sudo systemctl enable --now stepup-api
sudo systemctl enable --now stepup-web
sudo systemctl enable --now stepup-worker
```

### Reverse Proxy

Use the provided `deploy/nginx.conf` as a template. It proxies:

- `api.stepup-online.net` -> `api:4000`
- `stepup-online.net` -> `web:3000`

Do not expose Redis or Postgres publicly.

## Automation Scripts

| Script | Purpose |
|--------|---------|
| `scripts/db-seed.sh` | Seed base tenant roles, permissions, and admin tenant |
| `scripts/migration-check.sh` | Validate Prisma schema, check migrations, run typecheck |
| `scripts/health-check.sh` | Curl-based health checks for API, Web, and Redis |

## Testing

```bash
# Run the root test suite (Vitest)
pnpm test

# Watch mode
pnpm test:watch
```

## Contribution Guidelines

1. **Branch from `main`** for all new work.
2. **One concern per PR** — keep changes focused to a single app or package.
3. **Run checks before pushing**:
   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   ```
4. **Append-only Prisma** — when adding models, append to the end of `schema.prisma` inside a labeled block.
5. **Register routers** — new API modules must be imported and registered in `apps/api/src/server.ts`.
6. **Update the registry** — new StepUp apps need an entry in `packages/app-registry/src/index.ts`.
7. **Env validation** — all new API environment variables must be added to `apps/api/src/config/env.ts` and `.env.example`.
8. **Agent boundaries** — if multiple agents are active, respect the scope table in `CLAUDE.md` and coordinate shared-file edits.

## Product Specs

- `docs/stepup-build-vertical-runtime.md`: formal developer-facing specification for StepUp Build as a website, portal, backoffice, workflow, and schema generator.
- `docs/deploy-hostinger-kvm8.md`: deployment guide for the current 8-vCPU/32GB VPS target.

## Current StepUp domains

- `stepup-online.net`
- `stepup-online.info`
- `stepup-online.store`
- `stepup-online.xyz`
- `stepup-online.shop`
