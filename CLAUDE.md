# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

StepUp is a greenfield Business OS monorepo with a 78-app product surface. It is organized as a pnpm workspace with a Next.js frontend (`apps/web`), a Fastify API (`apps/api`), and a background worker (`apps/worker`). A shared app registry (`packages/app-registry`) encodes the product catalog and powers the AI app-generation platform (StepUp Build).

## Package Manager & Workspace

- Uses **pnpm** (`packageManager`: `pnpm@10.28.1`).
- Workspace defined in `pnpm-workspace.yaml`:
  - `apps/*`
  - `packages/*`

## Common Commands

**Root-level (run from repo root):**

```bash
# Install dependencies
pnpm install

# Start all apps in dev mode (parallel via Turbo)
pnpm dev

# Build all apps/packages
pnpm build

# Lint / typecheck all workspaces
pnpm lint
pnpm typecheck

# Run tests
pnpm test          # once
pnpm test:watch    # watch mode

# Run the background worker only
pnpm worker
```

**API (`apps/api`):**

```bash
cd apps/api

# Start dev server (tsx watch src/server.ts)
pnpm dev

# Prisma workflows
pnpm prisma:doctor      # diagnose env/schema readiness
pnpm prisma:bootstrap   # validate env, materialize schema (stops with clear error on failure)
pnpm prisma:backup      # local backup script
pnpm prisma:generate    # regenerate Prisma client
pnpm prisma:push        # push schema to db
pnpm prisma:validate    # validate schema
pnpm prisma:status      # migration status
```

**Web (`apps/web`):**

```bash
cd apps/web

# Next.js dev server
pnpm dev

# Reset Next.js cache and restart dev
pnpm dev:reset
```

**Worker (`apps/worker`):**

```bash
cd apps/worker
pnpm dev     # tsx watch src/index.ts
```

## Architecture

### Monorepo Layout

- `apps/api` — Fastify HTTP API with modular routers, Prisma ORM, and plugin-based auth/security.
- `apps/web` — Next.js 15 App Router frontend. Uses Tailwind CSS v4, `framer-motion`, `lucide-react`, and `@splinetool/react-spline`.
- `apps/worker` — BullMQ background job worker (TypeScript, ESM).
- `apps/android` — Android app (not TypeScript/Node).
- `packages/app-registry` — Central registry of all 78 StepUp apps, categories, and the Build runtime (modules, templates, sections, starter packs).
- `packages/types` — Shared TypeScript types consumed by API and web.
- `packages/i18n` — Shared internationalization.
- `packages/ui` — Shared UI primitives.

### API Structure (`apps/api/src`)

- `server.ts` — Fastify bootstrap. Registers security, OpenAPI/Swagger, auth, and all module routers.
- `config/env.ts` — Zod-validated environment variables. All env access must go through this.
- `plugins/` — Cross-cutting concerns:
  - `security.ts` — CORS, Helmet, rate limiting.
  - `auth.ts` — JWT auth plugin.
  - `openapi.ts` — Swagger/OpenAPI registration.
- `modules/` — One folder per app domain (e.g., `mail/`, `chat/`, `books/`, `build/`, `agents/`, `skills/`, `payments/`). Each typically exports a Fastify router.
- `lib/` — Shared infra: queue (BullMQ), socket (Socket.IO), storage (MinIO/S3-compatible).
- `prisma/schema.prisma` — SQLite-backed schema by default in local dev; Postgres supported in production.

### Web Structure (`apps/web`)

- `app/` — Next.js App Router.
- `next.config.ts` — Standalone output when `STEPUP_STANDALONE=true`; secure default headers.
- `transpilePackages` includes `@stepup/app-registry`, `@stepup/i18n`, `@stepup/types`.

### Build Runtime (StepUp Build)

`packages/app-registry` exports three registries:

1. `appRegistry` — the 78 StepUp apps with slugs, categories, statuses, and initial-focus arrays.
2. `getBuildRuntimeRegistry()` — the AI-generation runtime (modules, templates, sections, starter packs).
3. Helper: `getAppBySlug(slug)`.

Apps have a `status`: `foundation` (actively built) or `planned` (future). The Build product generates sites, portals, admin UIs, workflows, and schemas from starter packs and modules.

### Data & Messaging

- **Database**: Prisma with SQLite default (`DATABASE_URL=file:./prisma/dev.db`). Production targets Postgres via env.
- **Queue**: BullMQ backed by Redis (`REDIS_URL`). The worker and API share queue logic.
- **Realtime**: Socket.IO initialized in the API after the HTTP server starts.
- **File Storage**: MinIO/S3-compatible. Local dev falls back to `FILE_STORAGE_LOCAL_ROOT`.
- **Scheduler**: Reports scheduler runs periodic sweeps via `REPORTS_SCHEDULER_ENABLED` and `REPORTS_SCHEDULER_INTERVAL_SECONDS`.

### Environment & Security

- API env is strictly validated in `apps/api/src/config/env.ts`. Key variables include `JWT_SECRET`, `DATABASE_URL`, `REDIS_URL`, `LIVEKIT_URL`, `RAZORPAY_KEY_ID`, `SMTP_*`, storage credentials, and scheduler settings.
- Web env uses `NEXT_PUBLIC_API_BASE_URL` for the API origin.
- Docker Compose (`docker-compose.prod.yml`) orchestrates `api`, `web`, `worker`, `redis`, `postgres`, `minio`, and an optional `ollama` profile.

## Testing

- **Vitest** is configured at the root (`vitest.config.ts`) with `environment: "node"`.
- Test file glob: `apps/**/*.test.ts`, `packages/**/*.test.ts`.
- Example root test: `apps/web/index.test.ts`.

## Production Deployment

- API and worker Dockerfiles live in their respective `apps/` folders.
- Production env file expected at `deploy/stepup.prod.env`.
- Data volumes: `stepup_data` (SQLite/local storage), `redis_data`, `postgres_data`, `minio_data`.
- Ollama optional profile for local AI inference.
- Nginx reverse-proxy config provided at `deploy/nginx.conf`.
- Systemd service templates provided at `deploy/stepup-*.service`.

## Multi-Agent Coordination

When multiple Claude Code agents work in this repo simultaneously, observe these rules to avoid conflicts and overwriting each other's work.

### Agent Scope Boundaries

| Agent | Scope | Owned Directories | Do Not Touch |
|-------|-------|-------------------|--------------|
| **Agent 1 (Platform / Finance / Ops)** | Infra, money modules, supply chain | `apps/api/src/modules/{analytics,reports,books,gst,invoicing,payroll,spend,budget,bank-recon,inventory,purchase,manufacturing,quality,automate,flow,platform,settings,admin-console,storage,files,search,permissions,users}/`, `apps/web/app/workspace/{analytics,reports,books,gst,invoicing,payroll,spend,budget,bank-recon,inventory,purchase,manufacturing,quality,automate,flow,settings,admin-console,storage,files,search}/` | Other API modules, shared packages, `prisma/schema.prisma` (append-only) |
| **Agent 2 (Communication / Collaboration / HR / Marketing)** | Real-time, productivity, people | `apps/api/src/modules/{mail,chat,meet,calendar,desk,live-chat,knowledge-base,documents,writer,sheet,show,sign,notebook,todo,projects,timesheets,hr,recruit,attendance,leave,appraisals,learning,campaigns,sms-whatsapp,social-media,events,webinar,landing-page,page-sense}/`, `apps/web/app/workspace/{mail,chat,meet,calendar,desk,live-chat,knowledge-base,documents,writer,sheet,show,sign,notebook,todo,projects,timesheets,hr,recruit,attendance,leave,appraisals,learning,campaigns,sms-whatsapp,social-media,events,webinar,landing-page,page-sense}/` | Other API modules, shared packages, `prisma/schema.prisma` (append-only) |
| **Agent 3 (AI / Builder / Verticals / Security)** | AI runtime, builder, industry apps, security | `apps/api/src/modules/{atma,build,studio,tables,voice,music,agents,skills,sites,gym,school,clinic,hotel,restaurant,real-estate,ca-firm,salon,construction,vault,directory,assist,checkout,billing}/`, `apps/web/app/workspace/{atma,build,studio,tables,voice,music,sites,gym,school,clinic,hotel,restaurant,real-estate,ca-firm,salon,construction,vault,directory,assist,checkout,billing}/` | Other API modules, `prisma/schema.prisma` (read-only unless appending) |

### Shared File Rules

1. **`prisma/schema.prisma`** — Only append new models to the end of the file inside clearly labeled blocks (`// BEGIN: {module} models`). Do not edit existing models. If a model already exists for your module, use it. Coordinate schema changes through the coordinator agent if models are missing.
2. **`apps/api/src/server.ts`** — When adding a new module router, append the import and registration at the end of the respective import block and router registration block. Do not reorder or remove existing routers.
3. **`packages/app-registry/src/index.ts`** — Read-only unless explicitly tasked with adding a new app entry.
4. **`packages/types/src/index.ts`** — Add new types only; do not modify existing exported types.

### Coordination Protocol

- Each agent works only within its owned directories.
- Before modifying any shared file, verify with `git diff` that another agent has not changed it.
- After completing work, run `pnpm lint` and `pnpm typecheck` within your scope.
- Report back any missing Prisma models or server.ts wiring needs to the coordinator agent rather than editing shared files directly.

## Important Notes

- Do not add new modules to the API without registering their router in `apps/api/src/server.ts`.
- When adding a new StepUp app, update `packages/app-registry/src/index.ts` and `packages/types/src/index.ts` if new types are needed.
- `prisma:bootstrap` now validates `.env` resolution before `db push`; if it fails, it stops with a schema-engine message instead of silent failure.
- The API request parser preserves `rawBody` on JSON payloads for signature verification use cases.
- New modules added since last major revision include `agents`, `skills`, and `payments` under Agent 3 scope.
- Production deployment now supports Postgres, Redis, MinIO, and optional Ollama via `docker-compose.prod.yml`.
