# StepUp Deployment Ledger

Last updated: 2026-04-01
Repo: `C:\Users\HP\Downloads\attodev`

This file is the source of truth for deployment state, domain allocation, and what is safe vs unsafe to deploy.
It is intentionally strict. "Closed in repo scope" does not automatically mean "production-ready on the internet."

## Owned domains

- `stepup-online.in`
- `stepup-online.net`
- `stepup-online.info`
- `stepup-online.store`
- `stepup-online.xyz`
- `stepup-online.shop`

## Current server

- Host: `168.231.123.213`
- Access: `root` SSH works
- OS: Ubuntu Linux
- Current state:
  - Docker: not installed
  - Node.js: installed (`v22.22.2`)
  - npm: installed
  - pnpm: activated through Corepack
  - PM2: installed
  - Nginx: installed and active
  - Redis: installed and active
  - UFW: enabled for `22`, `80`, `443`
  - Deploy user: `stepup`
  - StepUp code path: `/srv/stepup/current`
  - Shared runtime path: `/srv/stepup/shared`

## Production deployment decision

The StepUp runtime stack was deployed to the server in this run, but it is not yet publicly cut over on the intended domains.

Reason:
- The repo still has shared production blockers:
  - tenant-aware request context is not finished across every module
  - notification center is incomplete
  - MinIO/file-storage integration is incomplete
  - BullMQ worker integration is not fully production-closed across the suite
  - OpenAPI/Swagger coverage is incomplete
  - realtime mutation events are incomplete
  - app-level i18n coverage is incomplete
  - Prisma production materialization/migration workflow is still unreliable
  - route/UI/cross-app production test breadth is incomplete
  - auth/session/audit hardening is incomplete
- DNS for the owned domains is not yet pointed at this server.
- TLS is not configured yet because DNS is not pointed here.
- The deployed web runtime still contains broader incomplete suite areas even though several apps are closed in repo scope.

## What is actually running on the server

- `stepup-web`
  - Status: online under PM2
  - Local bind: `127.0.0.1:3000`
- `stepup-api`
  - Status: online under PM2
  - Local bind: `127.0.0.1:4000`
- `stepup-worker`
  - Status: online under PM2
- `nginx`
  - Status: active
  - Host-header routing configured for:
    - `stepup-online.in`
    - `www.stepup-online.in`
    - `app.stepup-online.in`
    - `api.stepup-online.in`
    - redirect rules prepared for:
      - `stepup-online.net`
      - `stepup-online.info`
      - `stepup-online.store`
      - `stepup-online.shop`

## Public reachability status

- Server runtime configured: yes
- Public DNS cutover to this server: no
- Public TLS on this server: no
- Public production release complete: no

Current DNS observed during this run:
- `stepup-online.in` -> `2.57.91.91`
- `stepup-online.xyz` -> `2.57.91.91`

That means the configured server at `168.231.123.213` is not yet the live public target for those domains.

## Apps closed in repo scope

These apps are currently closed against their explicit repo-defined gap lists, but they are still not approved here for public production deployment as standalone internet services because the shared platform is not fully hardened:

- Reports
- Books
- Billing
- Checkout
- Invoicing
- Inventory
- Bank Reconciliation
- Mail
- Live Chat
- Payroll
- Purchase
- Spend
- Budget
- Calendar

## Deployable right now

Approved for public production deployment from this run:
- None, because DNS/TLS cutover and shared platform hardening are still incomplete

Approved for internal staging only after server provisioning:
- Web shell
- API
- Worker

Condition:
- now provisioned behind Nginx and PM2 on `168.231.123.213`
- still not public-production-approved
- must still complete DNS cutover
- must still complete TLS
- must still complete backup and recovery policy
- must still complete final hardening review

## Domain allocation plan

This is the recommended split to keep the public footprint clean and avoid painting ourselves into a corner.

### Primary public surfaces

- `stepup-online.in`
  - Role: primary public website and product marketing domain
  - Status: configured in nginx on `168.231.123.213`, but DNS not pointed there yet
  - Notes:
    - use as the main brand domain
    - route only public marketing, docs, pricing, contact, and safe public tools here

- `www.stepup-online.in`
  - Role: alias to `stepup-online.in`
  - Status: configured in nginx, DNS not pointed there yet

### App and API surfaces

- `app.stepup-online.in`
  - Role: authenticated StepUp web app
  - Status: configured in nginx on `168.231.123.213`, DNS not pointed there yet
  - Reason it is not publicly approved yet: shared platform is not fully production-hardened

- `api.stepup-online.in`
  - Role: Fastify API
  - Status: configured in nginx on `168.231.123.213`, DNS not pointed there yet
  - Reason it is not publicly approved yet: platform hardening and migration workflow remain incomplete

- `worker.stepup-online.in`
  - Role: no public DNS needed
  - Status: deployed internally through PM2, no public DNS needed

### Email domain

- `stepup-online.xyz`
  - Role: dedicated mail domain
  - Status: reserved, not configured for mail in this run
  - Planned mailboxes:
    - `vidit@stepup-online.xyz`
    - `support@stepup-online.xyz`
    - `hello@stepup-online.xyz`
    - `billing@stepup-online.xyz`
    - `security@stepup-online.xyz`
    - `noreply@stepup-online.xyz`
  - Required DNS before use:
    - MX
    - SPF
    - DKIM
    - DMARC

### Secondary/reserved domains

- `stepup-online.net`
  - Role: brand protection and redirect to `stepup-online.in`
  - Status: redirect rule configured on server, DNS not pointed there yet

- `stepup-online.info`
  - Role: docs/content/SEO reserve or redirect
  - Status: redirect rule configured on server, DNS not pointed there yet

- `stepup-online.store`
  - Role: commerce/store reserve
  - Status: redirect rule configured on server, DNS not pointed there yet

- `stepup-online.shop`
  - Role: shop reserve
  - Status: redirect rule configured on server, DNS not pointed there yet

## Recommended DNS map

When deployment is approved, use this layout:

- `A` record:
  - `stepup-online.in` -> `168.231.123.213`
  - `www.stepup-online.in` -> `168.231.123.213`
  - `app.stepup-online.in` -> `168.231.123.213`
  - `api.stepup-online.in` -> `168.231.123.213`
- mail DNS on `stepup-online.xyz`:
  - provider-specific MX
  - SPF TXT
  - DKIM TXT/CNAME
  - DMARC TXT
- redirect-only domains:
  - `stepup-online.net`
  - `stepup-online.info`
  - `stepup-online.store`
  - `stepup-online.shop`

## What another agent should treat as done

- Budget closed in repo scope
- Calendar closed in repo scope
- server provisioned with Node 22, PM2, Nginx, Redis, and UFW
- code uploaded to `/srv/stepup/current`
- production env created on server
- Linux build completed for API, web, and worker
- PM2 runtime started for API, web, and worker
- nginx host-header routing configured
- domain allocation plan established
- deploy decision remains honest: runtime deployed on server, but public DNS/TLS cutover not complete

## What another agent should treat as not done

- server provisioning
- TLS setup
- database backup strategy
- production secret generation and storage
- public DNS changes
- SMTP/provider setup for `stepup-online.xyz`
- any public production deployment of StepUp services

## Minimum server provisioning checklist before any real deployment

- install Node.js LTS
- install pnpm
- install Nginx
- install PM2 or prepare systemd services
- create deploy user
- disable password-only root operations after initial setup
- configure firewall for `22`, `80`, `443`
- configure TLS with Let's Encrypt
- create app directories under `/srv/stepup`
- define backup path for DB and file storage
- define log rotation

## Minimum production checklist before deploying app surfaces

- finalize production env file
- generate strong values for:
  - `JWT_SECRET`
  - `ADVERTISER_JWT_SECRET`
  - `VAULT_ENCRYPTION_KEY`
  - `AD_ADMIN_PASSWORD`
- choose real SMTP provider
- choose real file storage path/provider
- confirm Prisma production materialization workflow
- confirm worker queue behavior
- smoke test login, password reset, file output, mail send, report generation, checkout callback, and background jobs

## Deployment recommendation by surface

- Public marketing site on `stepup-online.in`
  - Server-ready, not public-live yet
  - Reason: DNS and TLS still pending, and wider suite hardening remains incomplete

- Authenticated app on `app.stepup-online.in`
  - Server-ready, not public-live yet
  - Reason: DNS and TLS still pending, and shared production blockers remain

- API on `api.stepup-online.in`
  - Server-ready, not public-live yet
  - Reason: DNS and TLS still pending, and platform hardening remains incomplete

- Mailboxes on `stepup-online.xyz`
  - Can be prepared independently of app deploy
  - Not configured in this run

## Short answer

As of this file:
- domains are planned
- server is reachable
- runtime is deployed on `168.231.123.213`
- owned domains are not yet pointed to this server
- no StepUp surface is honestly public-production-complete yet
