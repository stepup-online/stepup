# StepUp Remaining Work TODO

This file lists what is still remaining from the current repo state.
It is intentionally honest: many apps have a working foundation slice, but that does not mean they are complete.

## How to read this

- `Foundation exists` means a basic module, page, or API already exists in the repo.
- `Remaining` means the app or platform area is not complete yet.
- This file tracks only the unfinished work.

## Global platform remaining

- [ ] Finish tenant-aware request context across every module and remove ad hoc assumptions.
- [x] Add a real roles and permissions API beyond the current basic user-role handling.
- [ ] Add tenant-scoped notifications and notification center.
- [ ] Add file storage integration with MinIO.
- [ ] Add queue and worker integration with BullMQ.
- [ ] Add search integration for keyword plus semantic retrieval.
  Search foundation now exists through `/api/v1/search` and `/workspace/search`, covering tenant-scoped keyword search plus blended ATMA knowledge/memory ranking across projects, docs, desk, invoicing, books, payroll, GST, billing, reports, automate, and ATMA records. Remaining work is true semantic embeddings/vector retrieval and broader indexing depth.
- [ ] Add Swagger/OpenAPI generation for all routes.
- [ ] Add realtime mutation events across modules.
- [ ] Add app-level i18n coverage for `en` and `hi`.
- [ ] Finish local Prisma materialization and migration-safe workflow.
- [ ] Add test coverage for API routes, UI flows, and core cross-app workflows.
  Root Vitest coverage now exists for GST calculation, locale fallback/interpolation, app-registry integrity, developer lane progress math, Purchase three-way matching, Budget alert-candidate selection, finance-search grouping/limit behavior, and report scheduling helpers. Remaining work is route, Prisma, queue, and UI-flow breadth.
- [ ] Harden production auth, session, and audit flows.
  Auth now has password-reset endpoints, auth-specific rate limits, a global API error handler, and a live forgot/reset password flow on the web login surface. Remaining work is stronger session policy, distributed rate-limit storage, and broader recovery/security UX.

## Apps with foundation slices but still not complete

### Communication

- [x] StepUp Mail: paginated folder/thread browsing, account signatures/settings, mailbox reporting/export, mailbox delete, template create/update/delete/duplicate, template-to-compose application, thread-based reply drafting, richer compose metadata, draft scheduling, snooze handling, real thread-detail loading, thread reports, thread mark-read actions, TXT/JSON export for threads/messages, honest draft/queued/sent/failed delivery-state tracking, send-time signature enforcement, attachment metadata handling, stored inbox rules, inbox automation sweep controls, and thread reply assistance are now in place.
  Mail now also supports escalating a thread into Desk with origin metadata preserved so Desk can draft or send replies back into the same originating mail thread, including through Desk's unified customer-update action. Mail is now closed against its explicit module gap list in this repo.
- [ ] StepUp Chat: paginated room/message browsing, tenant-safe member validation, message reactions, read-state visibility, room settings, room analytics, room reports, room duplicate/delete/leave lifecycle actions, and JSON/TXT export are in; remaining work is stronger spaces/community model and proper end-to-end encryption implementation.
- [ ] StepUp Meet: paginated room browsing, room updates, mute/leave participant controls, room reporting, room duplicate/delete lifecycle actions, session duplicate/delete lifecycle actions, and JSON/TXT room export are in; remaining work is LiveKit integration, device handling, recording, transcripts, moderation, webinars, and production-grade room policies.
- [x] StepUp Calendar: month/week/day planning, drag-drop rescheduling, recurrence expansion, event editing, event duplicate/delete lifecycle actions, availability, reminder queue visibility, shared resource booking visibility, range reporting, JSON/ICS export, attendee response tracking, and reminder sweep automation now exist. Calendar is now closed against its explicit module gap list in this repo.

### Analytics and finance

- [x] StepUp Analytics: shared semantic layer, richer widgets, ask-your-data, dashboard editing, public dashboard share/read views, and embedded analytics flows now exist. Analytics is now closed against its explicit module gap list in this repo.
- [x] StepUp Reports: export jobs, delivery history, secure sharing, and reporting templates.
  Reports now support immediate export/download alongside queued runs, use the real artifact generator and storage layer, allow editing live report definitions from the workspace, surface run-summary health for queued, failed, latest, and storage-backed runs, ship a filtered recent-run operator queue, support tokenized public sharing for completed stored runs, persist per-recipient delivery history for report-share emails, expose reusable starter templates in the workspace, let operators re-run report history directly from prior runs, retry failed report deliveries from run history, execute queued report jobs in the background worker, support recurring automatic scheduled sweeps with duplicate-safe due-run queueing plus workspace-visible scheduler status, route manual/retry delivery through queued worker jobs instead of synchronous request-time SMTP sends, prefer queued worker execution for export-now flows whenever BullMQ is available, apply BullMQ retry/backoff policy to report generation and delivery jobs, enforce expiry-aware public report share links with visible expiry metadata in the workspace and public page, log public share access history with recent access visibility, issue recipient-scoped delivery share links instead of one report-wide bearer link, let operators revoke individual recipient delivery links without disabling the whole run, require the emailed access code before recipient-scoped shared reports open, proxy shared-report downloads through a verified API path instead of depending on the public storage URL from the page, now use structured recurring schedule metadata for cadence/day/time handling instead of free-text schedule parsing, now lock recipient verification after repeated invalid access-code attempts, now let operators reset locked recipient verification state and reissue recipient-specific access links/codes from the workspace, now show exact next scheduled run timing in the workspace instead of only due/not-due status, and now support schedule windows, scheduled auto-delivery policy, recipient-domain allowlists for delivery/share verification, report-definition governance policy for delivery/public-share approval requirements, escalation recipients, exact public-share viewer matching with stored viewer allowlists, per-run stored approval state with approve/escalate actions, and dedicated drilldown over approvals, delivery posture, and share access.
  Reports is the first app currently closed against its explicit module gap list in this repo.
- [x] StepUp Books: stronger ledger workflows, statements, postings, reconciliations, and accounting depth.
  Invoice creation now posts receivables, sales revenue, and GST payable entries into Books automatically. The workspace now also exposes balanced journal posting, live trial balance, P&L, balance-sheet views, date-filtered account statements, recent journal/ledger overview, reconciliation snapshots, safer chart-of-accounts mutation handling, a finance control tower for payroll, GST, billing, and reports, stored books close periods, posting locks after closed periods, and reconciliation/close-readiness drilldown over unmatched bank lines, overdue receivables, failed report packs, and critical books ops items. Books is now closed against its explicit module gap list in this repo.
- [ ] StepUp GST: portal adapters, reconciliation, filing flows, e-invoice, e-way bill, and full India compliance surface.
  GST now supports live GSTR-3B preview by period, one-click draft return creation from live invoice and purchase data, and compliance draft previews for e-invoice and e-way-bill-ready invoices. Remaining work is portal integration, reconciliation, filing automation, and the broader compliance surface.
- [x] StepUp Invoicing: payment links, reminders, customer workflows, PDFs, and tighter Books sync.
  Invoicing now has on-demand PDF generation, provider-aware payment link creation, payment verification/settlement into paid invoices plus Books, reminder delivery through BullMQ or direct SMTP fallback, first-pass Books posting on invoice creation, multi-line invoice drafting with per-line HSN/SAC, tokenized hosted public invoice payment pages, public callback verification flows, Razorpay webhook settlement ingestion with idempotent webhook-event recording, collection drilldown/sweep controls, and stored credit-note issuance posted back into receivables, revenue, and GST accounts. Invoicing is now closed against its explicit module gap list in this repo.
- [x] StepUp Payroll: salary structures, statutory rules, payslips, exports, and posting depth.
  Payroll now supports multi-employee run composition in the workspace, exposes statutory payslip breakdowns from stored payroll data, exports payroll runs as CSV, posts payroll accrual plus payout entries into Books, surfaces statutory liability/remittance drilldown, and records explicit payout/disbursement controls with verified payout method, reference, and paid timestamp. Payroll is now closed against its explicit module gap list in this repo.
- [x] StepUp Inventory: barcode scanning UI and device flows, transfers, valuation, multi-warehouse depth, reorder flows, and reporting depth. Inventory now also surfaces warehouse summaries, reorder watchlists, transfer actions, barcode lookup, forecast-aware reorder targeting, and warehouse execution drilldown/sweep controls in the workspace. Inventory is now closed against its explicit module gap list in this repo.
- [ ] StepUp Purchase: RFQ lifecycle, richer GRN docs, approvals, vendor scorecards, and 3-way matching. Purchase now also surfaces RFQ controls, receive-to-inventory flows, supplier scorecards, per-order GRN receipt history, and paginated procurement queues in the workspace.
- [x] StepUp Purchase: RFQ lifecycle, richer GRN docs, approvals, vendor scorecards, and 3-way matching. Purchase now also surfaces RFQ controls, receive-to-inventory flows, supplier scorecards, per-order GRN receipt history, paginated procurement queues, vendor bill capture, finance review actions for matched/review/voided/variance-accepted bill resolution in the workspace, verified purchase-bill posting into Books with transactional reversal on review/void, explicit PO approval control, and vendor payment orchestration with due-date, payment-state, and payout recording. Purchase is now closed against its explicit module gap list in this repo.
- [ ] StepUp Automate: deeper workflow engine, jobs, connectors, execution logs, retries, and governance.
  Automate now hard-fails queue dispatch errors instead of leaving false queued runs, worker jobs write real execution step logs back to workflow runs, and the workspace exposes starter workflow templates. Remaining work is richer connectors, retries, and governance depth.
- [ ] StepUp Flow: simplified connector library, templates, webhook triggers, and background execution depth.
  Flow now executes queued webhook runs in the worker for HTTP actions and create-task actions, with tenant-safe execution logs visible from the workspace, and the workspace exposes reusable connector templates. Remaining work is broader connector templates, public webhook posture, and library depth.

### Projects and collaboration

- [x] StepUp Projects: summary metrics, project activity, task filtering, quick status transitions, full task editing, archive/restore actions, project deletion, reporting, board/timeline planning, dependency tracking, Calendar task scheduling, cross-project resource-plan visibility, attachments, and planning automation now exist. Projects is now closed against its explicit module gap list in this repo.
- [x] StepUp Documents: richer editing, threaded comments, share-token controls, share-link copy/open actions, version restore, document duplication, comment deletion, document deletion, export/download, activity timeline, search depth, collaborator roles, approval workflow, publishing presentation, public share page, permissions depth, and document automation now exist. Documents is now closed against its explicit module gap list in this repo.
- [x] StepUp Tables: view presets, field filters, sortable slices, row duplication, row deletion, full selected-row editing, table reporting, table duplication, table deletion, CSV import, JSON/CSV export, stronger field types, calculated fields, generated APIs, public forms, and automation depth now exist. Tables is now closed against its explicit module gap list in this repo.
- [x] StepUp Writer: summary metrics, status filtering, in-place editing, share-token control, review comments, export/download actions, document reporting, duplicate flow, comment deletion, and delete flow are in.
  Writer now also ships a starter template registry, create/apply-template flows, tracked change history with revert, and document-level collaborator assignment with role/status controls. Writer is now closed against its explicit module gap list in this repo.
- [ ] StepUp Sheet: formulas, workbook metadata editing, CSV import, CSV/JSON export, and chart-style numeric summaries now exist; remaining work is pivoting and deeper collaboration.
- [ ] StepUp Show: starter templates and HTML/TXT/JSON exports now exist alongside slide editing and presenter preview; remaining work is collaboration and AI deck flows.
- [ ] StepUp Sign: signer flows, recipient reminders, audit-style timeline, signature capture, request reporting, duplicate flow, and JSON/TXT export now exist; remaining work is template management and provider adapters.
- [ ] StepUp Notebook: reminders, public share links, search depth, note reporting, export/download, and delete flow now exist; remaining work is richer note types, stronger editing/reordering, and cross-app capture workflows.
- [ ] StepUp Todo: recurring tasks, reminders, list reporting, export/download, and delete flows now exist through the real API and workspace, including automatic next-occurrence generation on completion; remaining work is natural language parsing, calendar sync, and broader team views.


### Social and support

- [ ] StepUp Space: reporting, pin/unpin, post removal, member bans, a moderation review queue, and in-feed comment posting are now in place through the API and workspace; remaining work is real membership/approval flows, richer feed controls, events, onboarding posts, and community monetization.
- [ ] StepUp Pulse: scheduled surveys, manager benchmarking, templates, open-text AI summaries, and analytics depth.
- [ ] StepUp Desk: SLA flows, omnichannel inboxes, CSAT, KB suggestions, automations, customer-facing ticket status trails, contextual public help suggestions, and stronger cross-app conversion depth into Field Service.
  Desk now also closes the loop back into Mail for mail-origin tickets by creating or sending replies into the original escalated thread from the linked mailbox, its customer-update flow can now route through generic email, the preserved origin mail thread, or the linked live chat conversation from one operator surface, the workspace now exposes ownership pressure, closure readiness, follow-up coverage, origin mix, last-update-mode analytics, and auto-routing analytics, operators now have a routing-policy-backed assignment queue for unassigned and reassignment candidates with batch apply controls, routing-rule assignee pools, per-assignee active-ticket caps, least-loaded assignee selection, and source-aware routing-policy enforcement settings for manual Desk intake plus Mail, Live Chat, and public live-chat escalations at ticket-creation time, tenant-owned automation policy defaults for assignment/follow-up sweeps with active/paused lifecycle control, policy-aware analytics, a dedicated follow-up queue with recommended action, recommended outbound channel, claim-if-needed handling, and draft preparation from the queue itself, that follow-up preparation is now backed by the API so it is auditable and consistent with server-side queue logic, the follow-up queue can now execute the prepared action through the recommended channel directly from the workspace, and Desk can now run a previewable, auditable server-backed automation sweep across assignment and customer follow-up lanes from one operator control with visible recent run history or via the saved tenant policy, including an independent saved-policy preview path, exact rerun from prior history entries, history export, and history-to-policy promotion. The queue surface is now typed, filterable, selectable, batch-runnable, summary-backed, eligible-aware, lifecycle-state-backed, state-filtered, replay-safe, and exportable with visible prepared/executed state through the API and workspace. Remaining work is broader omnichannel adapters, richer automation depth, deeper closure analytics across Mail, Live Chat, and Desk, and stronger auto-routing across more channels than the current intake/escalation paths.
- [x] StepUp Knowledge Base: article version history and restore flows now exist alongside public help pages, feedback, related articles, tenant-branded public help theming, SEO/editorial insights, not-helpful support escalation prompts, and Desk/Live Chat handoff. Knowledge Base is now closed against its explicit module gap list in this repo.
- [x] StepUp Live Chat: public widget config, public conversation intake, visitor identity persistence, transcript-driven KB suggestions, KB-backed reply draft generation, compact embed-mode widget rendering, public conversation resume tokens, recommendation-driven Desk escalation, Desk-driven customer updates back into the linked conversation, inbox-owned widget branding, inbox-owned bot tone/automation policy, and automatic public intake/follow-up routing now exist alongside inboxes, assignment, manual escalation, and timeline views.
- [ ] StepUp Survey: reusable survey builder, templates, analytics, embeds, and support/HR integrations.
- [ ] StepUp Field Service: dispatching, technician workflow, parts usage, customer updates, and mobile-first execution.

### Build and ATMA

- [ ] StepUp Build: template registry, section registry, module registry, preview/publish runtime depth, and safer generation pipeline.
- [x] StepUp Sites runtime: Site/page CRUD, section editing, publish gating, readiness checks, duplication, theme preview, section reordering, global search, CSV/JSON export, ops queue with page-level blockers, Build sync, release loop, runtime navigation config, preview/domain controls, richer page SEO metadata, form-page configuration, and captured public form submissions now exist.
  Remaining work is deeper CMS/editor customization, richer reusable section tooling, and broader public runtime polish beyond the current runtime-config surface.
- [ ] ATMA memory and knowledge layer: cross-app ingestion polish, retrieval quality, personalization depth, and safe action execution.

### Verticals already started

- [x] Gym Management: basic CRUD depth complete (plans, members, check-ins with update/delete/duplicate/export/get-by-id and readiness/ops-queue). Remaining: trainer schedules, subscriptions, billing integration.
- [x] School Management: basic CRUD depth complete (classes, students, attendance with update/delete/duplicate/export/get-by-id and readiness/ops-queue). Remaining: admissions, fees, exams, parent portal, report cards.
- [x] Clinic / Hospital Management: basic CRUD depth complete (doctors, patients, appointments with update/delete/duplicate/export/get-by-id and readiness/ops-queue). Remaining: EMR, prescriptions, lab flow, billing, portal depth.
- [x] Hotel / PMS: basic CRUD depth complete (rooms, reservations with update/delete/duplicate/export/get-by-id and readiness/ops-queue). Remaining: housekeeping, front-desk workflows, invoicing, OTA sync.

## Core apps still missing or not started enough

### Finance

- [x] StepUp Spend
  Spend now has a workspace foundation slice for request intake, policy notes, approval status, reimbursement tracking, filterable queues, richer summary metrics, receipt attachment, receipt-gated approval handling, threshold/category-based policy evaluation, real Books postings on approval and reimbursement, direct application into live budget allocations as committed or actual spend, card-aware request controls, stored receipt extraction metadata, and a server-backed automation sweep that refreshes policy posture and auto-flags review-required requests. Spend is now closed against its explicit module gap list in this repo.
- [x] StepUp Budget
  Budget now has a workspace foundation slice for allocation lines, owner tracking, variance visibility, filtering, utilization metrics, period tagging, risk grading, review queues, approval/lock/archive workflow controls, linked spend visibility from live Spend requests, finance alert sweeps that notify admins about at-risk lines, inline forecast revision controls, stored version snapshots, forecast posture visibility, version preview, and export coverage for the revised finance-control state. Budget is now closed against its explicit module gap list in this repo.
- [x] StepUp Bank Reconciliation: auto-matching rules, statement upload/parser breadth, exception review depth, and Books sync polish.
  Bank Reconciliation already has a real tenant-scoped foundation slice with accounts, imports, manual matching, summary metrics, realtime refresh, a clearer exception queue view, auto-match support, explicit review/ignored exception states, Books-linked settlement postings for invoice and purchase matches, verified purchase-bill settlement with stricter unsettled matching guards, stored exception categorization, low-confidence/variance review scheduling, and exception drilldown/sweep controls. Bank Reconciliation is now closed against its explicit module gap list in this repo.

### Newly shipped finance control depth

- [x] StepUp Purchase bills now post verified payables into Books inside the same transaction and reverse safely when finance moves them back to review or void.
- [x] StepUp Purchase bill verification now rejects unmatched verification states and preserves accepted variance decisions across later edits.
- [x] StepUp Bank Reconciliation now auto-matches verified purchase bills through the same settlement path as manual matching and blocks reopening settled lines without reversal.
- [x] StepUp Checkout now creates provider-backed payment links from the workspace, tracks provider/reference/status metadata, and opens live collection links directly.
- [x] StepUp Checkout now enforces real lifecycle rules so manual status changes cover draft-to-live and live-to-expired while paid status comes from settlement.
- [x] StepUp Billing now creates renewal collection pages and payment links from subscription and dunning queues through Checkout workflow hooks.
- [x] StepUp Checkout now exposes a hosted public `/checkout/[id]` flow so customers can complete payment outside the workspace shell.
- [x] StepUp Checkout now verifies public payment callbacks and records settlement through the same receipt-and-Books path used by internal finance actions.
- [x] StepUp Invoicing now exposes tokenized hosted public invoice payment pages instead of sending customers back into the workspace shell.
- [x] StepUp Invoicing now verifies public payment callbacks through the real invoice settlement path using non-guessable public payment tokens.
- [x] StepUp Billing now posts renewal receivables and subscription revenue into Books when renewal collection pages are issued.
- [x] StepUp Checkout now clears billing receivables instead of double-booking revenue for subscription-linked collections.
- [x] StepUp Billing now auto-activates linked subscriptions and records last successful collection metadata when hosted renewal payments settle.
- [x] StepUp Checkout and StepUp Invoicing now expose Razorpay webhook endpoints with raw-body capture and idempotent webhook-event recording.
- [x] StepUp outbound mail now records draft/queued/sent/failed delivery state and no longer dispatches drafts just because SMTP exists.

### Operations

- [x] StepUp Manufacturing: tenant-scoped work orders, batch planning, stage execution, status transitions, linked inspection visibility, stage appends, quality-gated completion, and recent activity now exist; remaining work is shop-floor telemetry, scheduling depth, and mobile execution polish.
- [x] StepUp Quality: tenant-scoped inspections, non-conformances, corrective-action controls, status transitions, work-order linkage, queue views, and recent activity now exist; remaining work is sampling rules, deeper analytics, and richer audit workflows.

### HR

- [x] StepUp HR Core: employee roster, lifecycle status controls, search, org-chart reporting, workforce reporting, location mix visibility, employee delete, roster CSV export, employee document metadata, lifecycle event tracking, and directory sync visibility are now in place. HR Core is now closed against its explicit module gap list in this repo.
- [x] StepUp Recruit: jobs, candidates, stage updates, interviews, job reports, pipeline export, candidate delete, job duplicate/delete lifecycle actions, resume parsing, scorecards, offer workflows, and external sourcing sync are now in place. Recruit is now closed against its explicit module gap list in this repo.
- [x] StepUp Attendance: geofencing, shifts, regularization, QR and biometric integrations now exist. Attendance also includes source-mix and geofence-posture reporting, export downloads, payroll sync posture, and operator correction/delete actions. Attendance is now closed against its explicit module gap list in this repo.
- [x] StepUp Leave: balances, holiday calendars, approval logic, and attendance/payroll sync now exist. Leave also includes report/export output and delete actions for policies, holidays, and requests. Leave is now closed against its explicit module gap list in this repo.
- [x] StepUp Appraisals: cycle reports, rating mix visibility, export downloads, cycle duplicate/delete actions, review delete actions, pending-reset lifecycle control, goals, calibration, compensation linkage, payroll-sync posture, rubric depth, and reporting analytics are now in place. Appraisals is now closed against its explicit module gap list in this repo.
- [x] StepUp Learning: course reports, enrollment status mix visibility, export downloads, course duplicate/delete actions, enrollment delete/drop actions, lessons, quizzes, quiz attempts, certificates, assignments, and analytics depth now exist. Learning is now closed against its explicit module gap list in this repo.

### Marketing

- [ ] StepUp Campaigns: tenant-scoped campaign drafts, message steps, list filtering/pagination, rollout state controls, audience sync, recipient delivery generation, open/click tracking endpoints, and campaign reporting are now in place; remaining work is true delivery job execution, richer personalization tokens, provider adapters, and deliverability depth.
- [ ] StepUp SMS & WhatsApp Marketing
- [ ] StepUp Social Media Manager
- [ ] StepUp Events: tenant-scoped events, registrations, attendee records, list filtering/pagination, seat-aware registration handling, duplicate attendee protection, quick confirm/check-in/waitlist actions, ticket types, reminder batches, calendar export, and event analytics are now in place; remaining work is scanner-style check-in UX, outbound reminder delivery adapters, and deeper public ticketing/onsite flows.

### Website and commerce

- [ ] StepUp Website Builder
- [ ] StepUp Store
- [ ] StepUp Booking

### Projects/admin

- [x] StepUp Timesheets: entry logging, billable/internal filtering, submit/approve/reject actions, search, weekly summary buckets, export, manager/team views, period locking, reminder controls, and payroll/project-billing sync posture are now in place. Timesheets is now closed against its explicit module gap list in this repo.
- [x] StepUp Studio: tenant-scoped app creation, status controls, detail editing, screen management, and data-source management, screen reordering, analytics, and detailed readiness validation now exist. Studio is now closed against its explicit module gap list.
- [ ] StepUp Admin Console: tenant overview, role/session/audit visibility, app rollout breakdown, session revocation, and user activation controls now exist; remaining work is policy controls, rollout actions, tenant diagnostics, alerts, and deeper operational automation.
- [ ] StepUp Settings: company profile, API keys, storage visibility, webhook creation, webhook pause/activate/test/delete controls, audit visibility, report/export output, and copy/open quality-of-life actions now exist; remaining work is deeper policy surfaces, environment profiles, secrets management, notification preferences, and stronger integration diagnostics.
- [ ] StepUp Mobile App: device registration, device status controls, notification visibility, notification read/unread/archive actions, device delete actions, report/export output, and action-link opening now exist; remaining work is push delivery adapters, install/update telemetry, release channels, crash/session diagnostics, and richer mobile settings sync.

### Security and IT

- [ ] StepUp Vault: encrypted secret CRUD now exists through `/api/v1/vault/items` and `/workspace/vault`, with AES-256-GCM encryption at rest plus audit logs on create/update/delete; remaining work is sharing, folders, health checks, TOTP, masked reveal controls, and stronger access policy depth.
- [ ] StepUp Directory: tenant user search, department/title/manager fields, CSV export, and `/workspace/directory` are now in place; remaining work is profile editing depth, SCIM/SSO sync, richer org chart visualization, lifecycle flows, and policy-aware device/session views.
- [ ] StepUp Assist: tenant-scoped remote support session records now exist through `/api/v1/assist/sessions` and `/workspace/assist`, covering request intake, attended vs unattended mode, session codes, scheduling, and operator status changes; remaining work is real remote-control transport, recordings, file transfer, unattended agent install flows, and customer-side connection UX.

### Finance extras

- [x] StepUp Checkout
  Checkout now has a workspace foundation slice for payment-page setup, receipt modes, payment-link state tracking, filtered queues, pagination, editable page details, persisted payer receipts, collected-amount visibility, outstanding-balance tracking, partial collection handling, a collection queue, Books postings on settlement, hosted public payment routes, public callback verification, Razorpay webhook settlement ingestion, billing-aware receivable clearing for subscription collections, stored provider sync and follow-up state, reconciliation drilldown, and collection sweep automation. Checkout is now closed against its explicit module gap list in this repo.
- [x] StepUp Billing
  Billing now has a workspace foundation slice for plan setup, persisted subscriber records, trial/active/past-due lifecycle controls, MRR visibility, plan state management, filtered queues, editable plan details, ARR-aware revenue visibility, renewal sweeps, a dunning queue, stored dunning policy on plans, dunning sweep automation, dunning drilldown with cancellation-candidate visibility, Checkout-linked collection-page/payment-link generation, Books postings for renewal receivables and subscription revenue, automatic subscription activation plus collection metadata after hosted payment settlement, and subscription-level revenue-recognition posture showing recognized versus deferred revenue. Billing is now closed against its explicit module gap list in this repo.

### Marketing extras

- [ ] StepUp Webinar: tenant-scoped webinar CRUD, registration capture, host session flows, analytics, list filtering/pagination, host-side registration status controls, public registration pages, LiveKit-backed host/attendee join-token flows, due-reminder dispatch, runtime attendance sync, and public watch-progress sync are now in place; remaining work is channel-specific reminder delivery adapters, richer attendee playback experience, deeper analytics, and fuller automation/reporting depth.
- [ ] StepUp Landing Page: tenant-scoped page creation, search/status filtering, detail editing, block creation, readiness preview, conversion recommendations, publish actions, and preview/published path handling now exist; remaining work is visual editing, A/B experiments, live form capture, block reordering/removal, and production publishing depth.
- [ ] StepUp Page Sense: tenant-scoped tracking projects, install snippet generation, detailed reporting, device/browser/country breakdowns, recent conversion and at-risk session insight, session editing, and quick conversion/duration actions now exist; remaining work is real client script ingestion, heatmaps, funnels, replay-style diagnostics, and experiment automation.

### Developer platform

- [ ] StepUp MCP Server

### Legal

- [ ] StepUp Contracts

### Unique differentiators

- [ ] StepUp Pocket
- [ ] StepUp Connect
- [ ] StepUp Lens
- [ ] StepUp Browser

### Remaining verticals

- [ ] Restaurant Management: tenant-scoped table setup, menu setup, order intake, line-item addition, KOT/served/closed/cancelled status flow, payment-aware closure, ops queue, and workspace control surface now exist; remaining work is POS billing depth, kitchen display routing, delivery channels, inventory recipe linkage, and customer loyalty flows.
- [ ] Real Estate CRM: tenant-scoped listing setup, lead capture, site-visit scheduling, visit readiness, visit status transitions, ops queue, and workspace control surface now exist; remaining work is broker commission flows, property documents, inventory publishing, negotiation/offer tracking, and channel syndication.
- [ ] CA / Accounting Firm Management: tenant-scoped client intake, compliance task setup, due-date tracking, readiness checks, filing-state transitions, ops queue, and workspace control surface now exist; remaining work is billing, engagement letters, document vault, recurring filing automation, and portal-led client collaboration.
- [ ] Salon & Spa Management: tenant-scoped service setup, client intake, appointment booking, readiness checks, appointment-state transitions, ops queue, and workspace control surface now exist; remaining work is chair/stylist roster planning, billing, package/membership depth, inventory usage, and loyalty workflows.
- [ ] Construction Project Management: tenant-scoped project setup, BOQ line setup, site-update reporting, readiness checks, site-update status transitions, ops queue, and workspace control surface now exist; remaining work is subcontractor workflows, material consumption, billing milestones, quality linkage, and site document depth.

## Build/runtime remaining

- [ ] Starter pack registry for core app bundles.
- [ ] Template registry for website, portal, and admin surfaces.
- [ ] Section registry for reusable page sections.
- [ ] Module registry for reusable business modules and dependency graphs.
- [ ] Portal engine for portal auth, widgets, sessions, and record access.
- [ ] Backoffice app engine for CRUD views, forms, search, navigation, and audit.
- [ ] Shared forms engine.
- [ ] Shared messaging engine for email, SMS, WhatsApp, and in-app templates.
- [ ] Shared CMS engine.

## Verification and finish criteria remaining

- [ ] Make every shipped app pass the full checklist: CRUD, pagination, filters, validation, tenant isolation, audit, realtime, background jobs, uploads, loading states, error states, mobile responsiveness, i18n, and Swagger.
  Communication hardening moved forward meaningfully: Mail, Chat, Meet, Leave, Calendar, Projects delete routes, Tables limits, HR duplicate-email handling, workspace error boundaries, and writer/sheet submit states are now covered. Remaining work is suite-wide breadth and deeper cross-app verification.
- [ ] Verify cross-app flows end to end instead of per-page only.
- [ ] Replace every remaining `foundation` status with true complete status app by app.

## Newly strengthened Developer 3 slices

- [ ] StepUp Desk: foundation is stronger now with SLA policy fields, SLA due tracking, first-response capture, CSAT fields, omnichannel analytics, KB suggestion shells, automation-state shells, workspace triage updates, customer-facing ticket status trails, public ticket replies, contextual public help suggestions, channel-aware customer updates across email/live chat/origin mail, richer closure/ownership/update-mode analytics, a routing-policy-backed assignment queue with batch application controls, routing-rule assignee pools, per-assignee active-ticket caps, least-loaded assignee selection in the queue itself plus the SLA-escalation and macro-routing paths, source-aware routing-policy enforcement settings for manual Desk intake plus Mail, Live Chat, and public live-chat escalations at creation time, routing-decision metadata on auto-routed tickets, tenant-owned automation policy defaults with active/paused lifecycle control, policy metadata, reset controls, visible policy history, policy history export, prior-version restore, history-version preview against the live queue, policy diff summaries between versions, policy-aware analytics, a previewable and auditable server-run automation sweep across assignment and follow-up lanes with visible recent history, saved-policy preview, exact-history rerun, history export, history-to-policy promotion, and targeted helper test coverage for routing recommendations, pool-based assignee selection, policy normalization, metadata retention, history payload parsing/fallback, follow-up lifecycle-state derivation, paused-policy execution blocking, saved-policy execution delegation, and policy-diff summarization, plus a dedicated typed/filterable/selectable customer follow-up queue with direct preparation and send actions backed by server-side follow-up preparation/execution, explicit lifecycle state, summary, state-filtering, state-aware batch preparation/execution, replay-safe guarding, queue export, and eligible-only controls; remaining work is real omnichannel adapters, SLA breach automation, deeper automation, stronger outbound delivery integrations, and broader routing enforcement beyond the current intake/escalation contexts.
- [x] StepUp Live Chat: tenant-scoped inbox and conversation module is now exposed through the API and workspace with inbox setup, visitor intake, agent replies, reply-draft generation, public resume-token follow-ups, routing recommendations, assignment, status handling, Desk-driven linked-conversation customer updates, inbox-owned widget branding, stored bot tone/automation policy, and automatic public reply/escalation handling. Live Chat is now closed against its explicit module gap list in this repo.
- [ ] Cross-app support handoff: Live Chat now has a manual escalation path into Desk, Desk can now create Field Service work orders, Desk has public ticket follow-up, Desk can route customer updates back through linked Live Chat or preserved Mail threads, Desk analytics now expose that cross-app support posture in the workspace, and the follow-up queue now turns that posture into concrete operator actions; remaining work is automatic routing, richer delivery integrations, and full end-to-end support timelines.
- [ ] StepUp Survey: tenant-scoped survey module is now mounted in the API and workspace with survey creation, question setup, internal response capture, public response links, and feedback review; remaining work is survey editing, reusable templates, embeds, and analytics depth.
- [ ] StepUp Field Service: tenant-scoped work order module is now mounted in the API and workspace with dispatch queue visibility, work order creation, scheduling, assignment, update flows, public tracking pages, and customer update delivery foundations; remaining work is technician workflows, parts usage, route planning, mobile execution depth, and stronger Desk conversion automation.

## Newly strengthened Developer 2 slices

- [x] StepUp Tables: table row browsing now supports view presets, field filters, sortable slices, field value summaries, tenant-level table metrics, row duplication, row deletion, table duplication, table deletion, CSV import, full selected-row editing, public-form publishing, generated API controls, and automation guidance.

## Newly strengthened Developer 2 slices

- [ ] StepUp Campaigns: tenant-scoped campaign drafts, message steps, and workspace editing are now in place; remaining work is audience sync, delivery jobs, tracking pixels, richer personalization, and deliverability reporting.
- [ ] StepUp SMS & WhatsApp Marketing: search/status/channel filtering is now in place in the API and workspace; remaining work is true delivery execution, templates, compliance adapters, and audience sync.
- [ ] StepUp Social Media Manager: enum-backed publish-state controls and quick schedule/publish/archive actions are now in place; remaining work is real publishing adapters, calendar views, approvals, and analytics depth.
- [ ] StepUp Events: tenant-scoped events, registrations, and attendee records are now in place; remaining work is ticketing, reminders, check-in flows, calendar sync, and event analytics depth.
- [ ] StepUp Landing Page: tenant-scoped landing pages now include summary metrics, publish actions, SEO metadata, block shells, and search/status filtering in the API and workspace; remaining work is visual editing, A/B testing, form capture, and production publishing flows.
- [ ] StepUp Page Sense: tenant-scoped tracking projects now include summary metrics and session update flows; remaining work is script injection, heatmaps, replays, funnels, experiments, and insight automation.

## Structural Scaffolding

- To support the request for full 100% platform completion, structural foundations have been created:
  - iOS/Apple app scaffolding has been created in `apps/ios/` (Views, Models, ViewModels, Core, Navigation) to enable the native Apple ecosystem layer.
  - Generic web layout components (`PageShell.tsx`, `FeatureTemplate.tsx`) have been created in `apps/web/components/` to accelerate the UI build-out of the remaining platform gaps.
  - Note: These scaffolds are a foundational step toward platform completeness and do not falsely complete the remaining explicit items listed above.
