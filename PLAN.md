# StepUp Master Build Plan

## Summary
- Treat this as a greenfield, full-scope StepUp program: build all named apps in the spec, plus the referenced dependency domains not fully enumerated there (`CRM`, `Invoices`, `Customers/Leads`, `Approvals`, `Leave`, `POS`, `Notifications`, `Subscriptions/Billing`) so the listed apps can function without gaps.
- Use a monorepo with `apps/web`, `apps/api`, `apps/worker`, `apps/mobile`, `packages/*`, and `infra/*`. Frontend is Next.js App Router, backend is a modular TypeScript API monolith, workers run BullMQ jobs, and all apps follow the same module contract.
- V1 architecture is a modular monolith with shared Postgres, Prisma, Redis, MinIO, Meilisearch, pgvector, Socket.IO, Ollama-first AI orchestration with Claude fallback, and LiveKit for meetings.
- Delivery is full parallel build after a short foundation stage: bootstrap the platform and scaffolding first, then run domain pods in parallel so every app lands on the same standards.
- Add `StepUp Build` as a first-class platform app: a Lovable/Emergent-style plain-language app generator for both StepUp-internal apps and externally deployable production apps.

## Implementation Changes
- Bootstrap the repo around a strict module template for every app: `router`, `service`, `schema`, `jobs`, `repository`, `events`, `swagger`, and matching web routes for list, create, detail, and edit views.
- Create shared platform modules first: identity/auth, tenancy, RBAC/permissions, audit log, file storage, notifications, search/indexing, AI orchestration, workflow runtime, integration credentials, export/PDF service, realtime gateway, and app registry/navigation.
- Standardize non-negotiable module behavior from day one: cursor pagination with default `20`, tenant scoping on all queries, Zod validation, audit log on all mutations, Socket.IO events on all mutations, BullMQ for background work, MinIO for uploads, Swagger docs, and `en`/`hi` i18n keys.
- Use a shared business-core layer for entities reused across suites: contacts, companies, customers, vendors, products, warehouses, accounts, taxes, invoices, payments, tasks, comments, activities, tags, attachments, templates, and approvals.
- Execute parallel domain pods after the platform is stable: Collaboration (`Mail`, `Chat`, `Meet`, `Calendar`, `Live Chat`), Finance/Revenue (`Books`, `GST`, `Payroll`, `Reports`, `Campaigns`, `SMS/WhatsApp`, `Store`, `Booking`), Operations (`Inventory`, `Purchase`, `Manufacturing`), People (`Recruit`, `Attendance`, `Learning`), Support/Growth (`Desk`, `Knowledge Base`, `Social`, `Website Builder`), Work/Data (`Projects`, `Timesheets`, `Documents`, `Analytics`, `Automate`, `Studio`, `Tables`), and Admin/Verticals/Mobile (`31-41`).
- Build vertical apps as compositions over the shared core instead of isolated silos. School, clinic, hotel, restaurant, real estate, CA firm, salon, and construction each get dedicated modules and UI, but reuse the common engine for contacts, billing, inventory, documents, scheduling, payments, and analytics.
- Implement AI as one shared ATMA service with module adapters: smart compose, extraction/OCR, summarization, classification, forecasting, semantic search, voice commands, and migration tools. Each app wires at least one concrete AI flow through that service.
- Implement `StepUp Build` on the same metadata system as the platform: prompt intake, intent-to-spec planner, schema/model generator, API/UI generator, test generator, verification runner, deployment pipeline, and human approval gates before schema changes and production deploys.

## Public APIs, Interfaces, and Types
- Define shared contracts in packages from the start: `TenantContext`, `AuthSession`, `CursorPage<T>`, `FilterDSL`, `SortSpec`, `AuditEvent`, `DomainEvent`, `FileAsset`, `NotificationPayload`, `IntegrationConnection`, `WorkflowDefinition`, `WorkflowRun`, `AIRequest`, `AIResult`, `AppManifest`, `ModuleCapability`, `GeneratedAppSpec`, and `DeploymentTarget`.
- Expose every module under `/api/v1/{module}` with standard endpoints for list, get, create, update, delete, plus consistent secondary surfaces: `/search`, `/actions/*`, `/ai/*`, `/imports`, `/exports`, and `/attachments` where relevant.
- Standardize realtime events across the platform: `module.record.created`, `module.record.updated`, `module.record.deleted`, `notification.created`, `workflow.run.updated`, `chat.message.*`, `meet.room.*`, and `build.run.*`.
- Standardize dashboard routes as `apps/web/app/(dashboard)/{module}/page.tsx`, `/new`, `/[id]`, and `/[id]/edit`, with sidebar/navigation generated from `AppManifest`.
- Give `StepUp Build` its own stable API surface: project definitions, prompt sessions, generation runs, preview environments, deployment records, and generated app manifests so internal and external apps share one control plane.

## Test Plan
- Platform tests: tenant isolation, permission enforcement, audit creation, job idempotency, MinIO uploads, search indexing, AI fallback from Ollama to Claude, realtime event emission, i18n key coverage, and OpenAPI generation.
- Per-app acceptance tests: CRUD, search/filter/pagination, list/detail/create/edit UI, loading/error/empty states, mobile responsiveness, toast feedback, BullMQ background path, and at least one working ATMA feature.
- Cross-app E2E tests: mail-to-ticket, email-to-CRM, calendar-to-meet, booking-to-payment-to-calendar, desk-to-knowledge suggestions, inventory-to-purchase-to-store sync, payroll-to-books journal posting, analytics/reporting over shared data, and website/store/live-chat lead capture.
- Security/compliance tests: encrypted credential storage, signed file access, Signal-based chat key flows, webhook verification, rate limiting, audit traceability, India-specific GST/payroll calculations, and sandbox integration tests for GST, payments, shipping, SMS, WhatsApp, and LiveKit.
- `StepUp Build` tests: prompt-to-spec generation, schema diff safety, generated CRUD quality, generated test pass rate, preview deploy success, rollback behavior, and approval-gated production deploys.

## Assumptions
- The current workspace is greenfield and contains no existing StepUp application code to preserve.
- The user-selected defaults are locked in: full parallel build, modular monolith for v1, and `StepUp Build` serving both internal StepUp generation and external Lovable/Emergent-style production app creation.
- Mobile is planned after the shared web/API foundations are stable, but it uses the same contracts, auth, notifications, and offline data model.
- External integrations ship behind adapter interfaces with sandbox-first verification; tenant-specific production credentials are configured later without changing module contracts.
- Reference repos are used for architecture patterns only; StepUp is implemented as an original system with its own schemas, APIs, UI, and deployment flow.
