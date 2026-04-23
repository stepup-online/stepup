# StepUp Work Division — 3 Developers

Each developer owns ~33% of the total remaining work.
Divided by domain expertise to minimize context switching.

---

## 👨‍💻 Developer 1 — Platform Core + Finance + Operations

**Focus:** Backend infrastructure, money modules, supply chain

---

### Shipped foundation milestones
- [x] Foundation slice shipped for StepUp Analytics
- [x] Foundation slice shipped for StepUp Reports
- [x] Foundation slice shipped for StepUp Books
- [x] Foundation slice shipped for StepUp GST
- [x] Foundation slice shipped for StepUp Invoicing
- [x] Foundation slice shipped for StepUp Payroll
- [x] Foundation slice shipped for StepUp Inventory
- [x] Foundation slice shipped for StepUp Purchase
- [x] Foundation slice shipped for StepUp Automate
- [x] Foundation slice shipped for StepUp Flow

### Global Platform (owns all infra/platform work)
- [ ] Finish tenant-aware request context across every module and remove ad hoc assumptions.
- [x] Add a real roles and permissions API beyond the current basic user-role handling.
- [x] Add tenant-scoped notifications and notification center.
- [x] Add file storage integration with MinIO.
- [x] Add queue and worker integration with BullMQ.
- [ ] Add search integration for keyword plus semantic retrieval.
  Search foundation is now mounted through `/api/v1/search` and `/workspace/search`, with tenant-scoped keyword search plus blended ATMA knowledge/memory ranking across projects, docs, desk, invoicing, books, payroll, GST, billing, reports, automate, and ATMA records. Remaining work is true semantic embeddings/vector retrieval and broader indexing depth.
- [x] Add Swagger/OpenAPI generation for all routes.
- [x] Add realtime mutation events across modules.
- [ ] Add app-level i18n coverage for `en` and `hi`.
- [ ] Finish local Prisma materialization and migration-safe workflow.
- [ ] Add test coverage for API routes, UI flows, and core cross-app workflows.
  Root Vitest coverage now exists for GST calculation, locale fallback/interpolation, app-registry integrity, developer lane math, Purchase matching, Budget alert selection, finance-search grouping/limit behavior, and report scheduling helpers. Remaining work is route, Prisma, queue, and UI-flow breadth.
- [ ] Harden production auth, session, and audit flows.
  Auth now has password-reset endpoints, auth-specific rate limits, and a global API error handler. Remaining work is broader auth policy hardening and distributed rate-limit storage.

### Build/Runtime Platform
- [ ] Starter pack registry for core app bundles.
- [ ] Template registry for website, portal, and admin surfaces.
- [ ] Section registry for reusable page sections.
- [ ] Module registry for reusable business modules and dependency graphs.
- [ ] Portal engine for portal auth, widgets, sessions, and record access.
- [ ] Backoffice app engine for CRUD views, forms, search, navigation, and audit.
- [ ] Shared forms engine.
- [ ] Shared messaging engine for email, SMS, WhatsApp, and in-app templates.
- [ ] Shared CMS engine.

### Finance Apps (foundation exists — needs depth)
- [ ] StepUp Books: stronger ledger workflows, statements, postings, reconciliations, and accounting depth.
  Invoice creation now posts receivables, sales revenue, and GST payable entries into Books automatically. The workspace now also exposes balanced journal posting, live trial balance, P&L, balance-sheet views, date-filtered account statements, recent journal/ledger overview, reconciliation snapshots, safer chart-of-accounts mutation handling, and a finance control tower for payroll, GST, billing, and reports. Remaining work is broader reconciliations and reporting depth.
- [ ] StepUp GST: portal adapters, reconciliation, filing flows, e-invoice, e-way bill, and full India compliance surface.
  GST now supports live GSTR-3B preview by period, one-click draft return creation from live invoice and purchase data, and compliance draft previews for e-invoice and e-way-bill-ready invoices. Remaining work is portal integration, reconciliation, filing automation, and the broader compliance surface.
- [ ] StepUp Invoicing: payment links, reminders, customer workflows, PDFs, and tighter Books sync.
  Invoicing now has on-demand PDF generation, provider-aware payment link creation, payment verification/settlement into paid invoices plus Books, queued reminder dispatch, first-pass Books posting on invoice creation, multi-line invoice drafting with per-line HSN/SAC, tokenized hosted public invoice payment pages, public callback verification flows, and Razorpay webhook settlement ingestion with idempotent webhook-event recording. Remaining work is richer customer self-serve flows, send-time delivery, and deeper accounting reconciliation.
- [ ] StepUp Payroll: salary structures, statutory rules, payslips, exports, and posting depth.
  Payroll now supports multi-employee run composition in the workspace, exposes statutory payslip breakdowns from stored payroll data, exports payroll runs as CSV, and now posts payroll accrual plus payout entries into Books on processed and paid transitions. Remaining work is broader payroll controls.
- [ ] StepUp Analytics: shared semantic layer, richer widgets, ask-your-data, dashboard editing, and embedded analytics flows.
  Analytics now supports public dashboard share links, public read views using dashboard share tokens, dashboard editing, and a first-pass ask-your-data assistant over support, finance, invoice, automation, and inventory metrics. Remaining work is richer widgets, a broader semantic layer, and embedded analytics surfaces.
- [ ] StepUp Reports: export jobs, delivery history, secure sharing, and reporting templates.
  Reports now support immediate export/download alongside queued runs, use the real artifact generator and storage layer, allow editing live report definitions from the workspace, surface run-summary health for queued, failed, latest, and storage-backed runs, ship a filtered recent-run operator queue, support tokenized public sharing for completed stored runs, persist per-recipient delivery history for report-share emails, expose reusable starter templates in the workspace, let operators re-run report history directly from prior runs, retry failed report deliveries from run history, execute queued report jobs in the background worker, support recurring automatic scheduled sweeps with duplicate-safe due-run queueing plus workspace-visible scheduler status, route manual/retry report delivery through queued worker jobs instead of synchronous request-time SMTP sends, prefer queued worker execution for export-now flows when BullMQ is available, apply BullMQ retry/backoff policy to report generation and delivery jobs, enforce expiry-aware public report share links with visible expiry metadata in the workspace and public page, log public share access history with recent access visibility, issue recipient-scoped delivery share links instead of one shared bearer link per report run, let operators revoke individual recipient share links without disabling the whole run, require an emailed access code before recipient-scoped shared reports open, proxy shared-report downloads through a verified API path instead of depending on the public storage URL from the page, now use structured recurring schedule metadata for cadence/day/time handling instead of free-text schedule parsing, now lock recipient verification after repeated invalid access-code attempts, now show exact next scheduled run timing in the workspace instead of only due/not-due status, and now require the intended recipient email alongside the emailed access code for recipient-scoped report links. Remaining work is richer schedule policies and stronger recipient identity constraints beyond emailed link-plus-code.
- [ ] StepUp Automate: deeper workflow engine, jobs, connectors, execution logs, retries, and governance.
  Automate now hard-fails queue dispatch errors instead of leaving false queued runs, worker jobs write real execution step logs back to workflow runs, and the workspace exposes starter workflow templates. Remaining work is richer connectors, retries, and governance depth.
- [ ] StepUp Flow: simplified connector library, templates, webhook triggers, and background execution depth.
  Flow now executes queued webhook runs in the worker for HTTP actions and create-task actions, with tenant-safe execution logs visible from the workspace, and the workspace exposes reusable connector templates. Remaining work is broader connector templates, public webhook posture, and library depth.

### Newly shipped depth on top of foundation
- [x] StepUp Books workspace now exposes trial balance, P&L, balance sheet, and balanced journal posting.
- [x] StepUp Books now supports date-filtered account statements and a recent journal/ledger overview in the workspace.
- [x] StepUp GST now previews live GSTR-3B periods and creates draft returns from live data.
- [x] StepUp Invoicing now supports multi-line invoice drafting with per-line HSN/SAC and draft totals.
- [x] StepUp Payroll now supports multi-employee payroll composition, statutory payslip breakdown visibility, and CSV export.
- [x] StepUp Analytics now exposes public share links, public dashboard reads, dashboard editing, and ask-your-data answers.
- [x] StepUp Reports now supports immediate export/download using the real report generator and storage layer, plus live definition editing.
- [x] StepUp Automate now records real queued execution logs, fails queue-dispatch errors honestly, and surfaces starter templates.
- [x] StepUp Flow now executes background webhook runs for HTTP and create-task actions and ships reusable connector templates.
- [x] StepUp Spend workspace foundation is now shipped.
- [x] StepUp Budget workspace foundation is now shipped.
- [x] StepUp Checkout workspace foundation is now shipped.
- [x] StepUp Billing workspace foundation is now shipped.
- [x] StepUp Spend now supports filterable approval queues, receipt-required policy checks, and richer finance summary metrics.
- [x] StepUp Spend now posts approval and reimbursement entries into Books, enforces receipt-gated approval transitions, and surfaces deeper policy-review outcomes.
- [x] StepUp Spend now supports receipt attachment plus threshold/category-based policy evaluation with receipt-required and review states.
- [x] StepUp Spend now applies requests into live budget lines as committed or actual spend with duplicate protection and committed-to-actual rollover.
- [x] StepUp Budget now supports filterable allocation lists and richer variance/utilization metrics.
- [x] StepUp Budget now supports period-tagged allocations, risk grading, review queues, and approval/lock/archive workflow controls.
- [x] StepUp Budget now exposes linked spend previews and can run finance alert sweeps that notify admin recipients about at-risk lines.
- [x] StepUp Books now hardens chart-of-accounts creation with duplicate-code conflict handling and inline workspace feedback.
- [x] StepUp platform now ships password-reset request and reset completion APIs with single-use expiring tokens.
- [x] StepUp web auth now exposes forgot-password and reset-password flows directly from the login surface.
- [x] StepUp transactional email delivery now processes invoice reminders and reset emails through BullMQ or direct SMTP fallback with honest queued-vs-direct audit reporting.
- [x] StepUp env bootstrap now documents the full API configuration surface and no longer ships baked-in JWT example defaults.
- [x] StepUp now has an initial automated test harness covering GST calculation, locale fallback, and registry integrity.
- [x] StepUp automated tests now also cover developer progress lane math and app-to-lane ownership mapping.
- [x] StepUp automated tests now also cover Purchase three-way matching and Budget alert-candidate selection.
- [x] StepUp Checkout now supports filtered page queues, editable page details, and paginated control of live/paid collections.
- [x] StepUp Billing now supports filtered plan queues, editable plan details, and ARR-aware recurring revenue math.
- [x] StepUp Bank Reconciliation now supports explicit review and ignored exception states alongside auto-match queue handling.
- [x] StepUp Bank Reconciliation now posts Books-linked settlement entries for invoice and purchase matches with direction checks.
- [x] StepUp Checkout now persists payer receipts and collected-amount visibility when payment pages settle.
- [x] StepUp Checkout now tracks outstanding balances, partial collections, collection queues, and Books postings on receipt settlement.
- [x] StepUp Billing now persists subscriber records with trial/active/past-due lifecycle controls and auto-synced plan totals.
- [x] StepUp Billing now runs renewal sweeps, exposes a dunning queue, and supports real subscription renewals from the workspace.
- [x] StepUp Purchase bills now post verified payables into Books inside the same transaction and reverse cleanly on review/void transitions.
- [x] StepUp Purchase bill verification now rejects non-matched states, preserves accepted variance decisions, and avoids duplicate posting drift.
- [x] StepUp Bank Reconciliation now auto-matches verified purchase bills through the real settlement flow and blocks reopening settled lines without reversal.
- [x] StepUp Checkout now creates provider-backed payment links from the workspace, tracks provider/reference/status metadata, and opens live collection links directly.
- [x] StepUp Checkout now enforces real lifecycle rules so manual status changes only cover draft-to-live and live-to-expired while paid status comes from receipt settlement.
- [x] StepUp Billing now creates renewal collection pages and payment links from subscription and dunning queues through Checkout workflow hooks.
- [x] StepUp Checkout now ships a hosted public `/checkout/[id]` payment surface for customer-facing collection flows.
- [x] StepUp Checkout now verifies public payment callbacks and records settlement through the same receipt-and-Books path used internally.
- [x] StepUp Invoicing now ships tokenized hosted public invoice payment pages instead of relying on workspace-auth-only payment returns.
- [x] StepUp Invoicing now verifies public hosted payment callbacks through the real invoice settlement path using non-guessable public payment tokens.
- [x] StepUp Billing now posts renewal receivables and subscription revenue into Books when renewal collection pages are issued.
- [x] StepUp Checkout now clears billing receivables instead of double-booking revenue for subscription-linked collections.
- [x] StepUp Billing now auto-activates linked subscriptions and records last successful collection metadata when hosted renewal payments settle.
- [x] StepUp Checkout and StepUp Invoicing now expose Razorpay webhook endpoints with raw-body capture and idempotent webhook-event recording.
- [x] StepUp outbound mail now records draft/queued/sent/failed delivery state and no longer dispatches drafts just because SMTP exists.
- [x] StepUp shared search now covers Books, Payroll, GST, Billing, and Reports alongside the existing project, doc, desk, invoice, automate, and ATMA surfaces.
- [x] StepUp Books now exposes a cross-finance control-tower snapshot for payroll, GST liabilities, billing collections, and report-run health.
- [x] StepUp Reports now surface per-definition run health, latest run status, and storage-backed run counts in the workspace.
- [x] StepUp Payroll now posts accrual and payout entries into Books as runs move through processed and paid states.
- [x] StepUp Reports now expose a filtered recent-run operator queue with report-linked status visibility.
- [x] StepUp finance search now has automated coverage for grouping, metadata retention, and limit behavior.
- [x] StepUp Reports now support tokenized public share links for completed stored exports.
- [x] StepUp Reports now ship a public shared-report page for external file access without workspace auth.
- [x] StepUp Reports now persist per-recipient report delivery history with sent/failed status and share-link delivery.
- [x] StepUp Reports now ship reusable starter templates for finance, payroll, compliance, and ops report setup.
- [x] StepUp Reports now let operators re-run and recover report history directly from prior runs.
- [x] StepUp Reports now let operators retry failed report deliveries directly from run history.
- [x] StepUp Reports operator queue now supports direct re-run actions on recent runs as well as per-definition history.
- [x] StepUp Reports now show due-status for scheduled reports and can queue due runs through a manual schedule sweep.
- [x] StepUp Reports now execute queued report runs in the background worker instead of leaving `reports.run` jobs stranded.
- [x] StepUp Reports now support recurring automatic scheduled sweeps through BullMQ, with duplicate-safe due-run queueing and workspace-visible scheduler status.
- [x] StepUp Reports now queue manual and retry delivery jobs through the worker instead of doing SMTP work inside the HTTP request path.
- [x] StepUp Reports now prefer queued worker execution for export-now requests whenever BullMQ is available, with direct generation only as a queue-disabled fallback.
- [x] StepUp Reports now apply retry/backoff policy to queued generation and delivery jobs through BullMQ.
- [x] StepUp Reports now enforce expiring public share links instead of open-ended report-share tokens.
- [x] StepUp Reports now log and surface recent public share access history for governance and audit visibility.
- [x] StepUp Reports delivery emails now create recipient-scoped share links instead of reusing one report-wide bearer link.
- [x] StepUp Reports now let operators revoke individual recipient delivery links from the workspace.
- [x] StepUp Reports recipient delivery links now require the emailed access code before opening the shared export.
- [x] StepUp Reports shared pages now fetch verified download links through the API instead of exposing the stored file URL directly.
- [x] StepUp Reports now support structured recurring scheduling with cadence/day/time metadata instead of relying on phrase-based schedule parsing.
- [x] StepUp Reports now lock recipient verification after repeated invalid access-code attempts on shared delivery links.
- [x] StepUp Reports now surface exact next scheduled run timing instead of only cadence and due-state summaries.
- [x] StepUp Reports now require recipient email confirmation alongside the emailed access code for recipient-scoped shared links.
- [x] StepUp Manufacturing now ships a real workspace with work-order creation, batch planning, and stage-by-stage execution controls.
- [x] StepUp Quality now ships a real workspace with inspections, non-conformance capture, and corrective-action status controls.
- [x] StepUp Inventory now supports warehouse summaries, reorder watchlists, and explicit warehouse transfer actions.
- [x] StepUp Purchase now supports RFQ tracking and vendor scorecards alongside receive-to-inventory controls.
- [x] StepUp Purchase now keeps GRN receipt history visible per order and uses paginated procurement queues in the workspace.
- [x] StepUp Purchase now supports vendor bill review actions with matched, review, voided, and variance-accepted finance resolution states.

### Finance Apps (not started)
- [ ] StepUp Spend
  Spend now has a workspace foundation slice for request intake, policy notes, approval status, reimbursement tracking, filterable queues, richer summary metrics, receipt attachment, receipt-gated approval handling, threshold/category-based policy evaluation, and real Books postings on approval and reimbursement. Remaining work is cards, OCR extraction, and deeper policy automation depth.
- [ ] StepUp Budget
  Budget now has a workspace foundation slice for allocation lines, owner tracking, variance visibility, filtering, utilization metrics, period tagging, risk grading, review queues, and approval/lock/archive workflow controls. Remaining work is alerts, policy-driven approvals, and deeper finance controls.
- [ ] StepUp Bank Reconciliation
  Bank Reconciliation already has a real tenant-scoped foundation slice with accounts, imports, manual matching, summary metrics, realtime refresh, auto-match support, explicit review/ignored exception handling, Books-linked settlement postings for invoice and purchase matches, and purchase-bill-aware settlement handling with stricter verified/unsettled matching guards. Remaining work is statement file parsing and broader reconciliation depth.
- [ ] StepUp Checkout
  Checkout now has a workspace foundation slice for payment-page setup, receipt modes, provider-backed payment-link creation, link status/expiry tracking, filtered queues, pagination, editable page details, persisted payer receipts, collected-amount visibility, outstanding-balance tracking, partial collection handling, lifecycle guardrails, a collection queue, Books postings on settlement, a hosted public checkout route, public payment verification callbacks, Razorpay webhook settlement ingestion, and billing-aware receivable clearing for subscription collections. Remaining work is branded page-delivery polish and deeper customer-facing workflow polish.
- [ ] StepUp Billing
  Billing now has a workspace foundation slice for plan setup, persisted subscriber records, trial/active/past-due lifecycle controls, MRR visibility, plan state management, filtered queues, editable plan details, ARR-aware revenue visibility, renewal sweeps, a dunning queue, real subscription renewals, Checkout-linked collection-page/payment-link generation for renewals, Books postings for renewal receivables/revenue, and automatic subscription activation plus collection metadata after hosted payment settlement. Remaining work is metering, portals, and broader revenue-recognition depth.

### Operations Apps (foundation exists — needs depth)
- [x] StepUp Manufacturing: tenant-scoped work orders, batch planning, stage execution, status transitions, linked inspection visibility, stage appends, quality-gated completion, and recent activity now exist; remaining work is shop-floor telemetry, scheduling depth, and mobile execution polish.
- [x] StepUp Quality: tenant-scoped inspections, non-conformances, corrective-action controls, status transitions, work-order linkage, queue views, and recent activity now exist; remaining work is sampling rules, deeper analytics, and richer audit workflows.

### Supply Chain (foundation exists — needs depth)
- [ ] StepUp Inventory: barcode scanning UI and device flows, transfers, valuation, warehouses, reorder flows, and reporting depth.
  Inventory now supports barcode lookup, warehouse summaries, transfer actions, and reorder watchlists in the workspace. Remaining work is richer valuation/reporting depth and broader device-first warehouse execution.
- [ ] StepUp Purchase: RFQ lifecycle, receipts/GRN, approvals, vendor scorecards, and 3-way matching.
  Purchase now supports receive-to-inventory controls, RFQ tracking, vendor scorecards, per-order GRN receipt history, paginated procurement queues, finance bill review actions, and verified purchase-bill posting into Books with safe reversal on review/void. Remaining work is richer approval policying and deeper 3-way matching.

### Verification (owns finance/ops/platform)
- [ ] Verify every finance and ops app passes: CRUD, pagination, filters, validation, tenant isolation, audit, realtime, background jobs, uploads, loading/error states, mobile responsiveness, i18n, Swagger.
  Platform verification now also includes a passing root test run plus clean API/web typecheck and build after auth, mail, and budget/books hardening. Remaining work is much broader end-to-end coverage.


## 👨‍💻 Developer 2 — Communication + Collaboration + HR + Marketing

**Focus:** Real-time features, productivity suite, people management

---

### Shipped foundation milestones
- [x] Foundation slice shipped for StepUp Mail
- [x] Foundation slice shipped for StepUp Chat
- [x] StepUp Chat now supports message reactions and read-state visibility in the workspace
- [x] Foundation slice shipped for StepUp Meet
- [x] StepUp Meet now supports room updates plus participant mute/leave controls in the workspace
- [x] Foundation slice shipped for StepUp Calendar
- [x] StepUp Calendar now supports editing event details, recurrence, timing, and optional Meet room creation from existing events
- [x] Foundation slice shipped for StepUp Projects
- [x] Foundation slice shipped for StepUp Documents
- [x] Foundation slice shipped for StepUp Tables
- [x] Foundation slice shipped for StepUp Voice
- [x] Foundation slice shipped for StepUp Music
- [x] StepUp SMS & WhatsApp now supports search/status/channel filtering in the API and workspace
- [x] StepUp Social Media Manager now uses enum-backed status controls plus quick schedule/publish/archive actions
- [x] StepUp Landing Page now supports search/status filtering in the API and workspace list
- [x] StepUp Voice now persists presets and generation jobs through tenant-scoped API routes
- [x] StepUp Music now persists project briefs and render jobs through tenant-scoped API routes
- [x] StepUp Projects now surfaces tenant summary metrics and project-level update flows
- [x] StepUp Documents now surfaces tenant library metrics in the workspace
- [x] StepUp Tables now surfaces tenant summary metrics in the workspace

### Communication Apps (foundation exists — needs depth)
- [ ] StepUp Mail: paginated inbox/thread browsing, mailbox settings, mailbox reporting/export, mailbox delete, template create/update/delete/duplicate, template-to-compose application, reply drafting from threads, compose metadata, snooze flows, real thread-detail loading, thread reports, thread mark-read actions, TXT/JSON export for threads/messages, and honest draft/queued/sent/failed delivery-state tracking are now in place; remaining work is real IMAP/SMTP sync, richer attachments pipeline, signatures at send-time across providers, and deeper AI assistance.
- [ ] StepUp Chat: paginated rooms/messages, tenant-safe member validation, reaction/read-state UX, room settings, room analytics, room reports, room duplicate/delete/leave lifecycle actions, and JSON/TXT room export are now in place; remaining work is stronger spaces/community depth and proper end-to-end encryption implementation.
- [ ] StepUp Meet: paginated room browsing, room updates, participant mute/leave controls, room reporting, room duplicate/delete lifecycle actions, session duplicate/delete lifecycle actions, and JSON/TXT room export are now in place; remaining work is deeper LiveKit/device handling, recordings/transcripts, moderation, webinars, and production-grade room policies.
- [ ] StepUp Calendar: month/week/day planning, drag-drop rescheduling, recurrence expansion, event editing, event duplicate/delete lifecycle actions, availability, reminder queue visibility, shared resource booking visibility, range reporting, and JSON/ICS export now exist; remaining work is smarter booking workflows, stronger reminder delivery, and deeper Meet/device/runtime integration.
- [x] StepUp Mail now has reusable templates, mailbox signatures/settings, richer compose metadata, and thread-focused browsing in the workspace
- [x] StepUp Mail now supports snooze handling and template editing from the workspace

### Collaboration Apps (foundation exists — needs depth)
- [ ] StepUp Projects: summary metrics, project activity, task filtering, quick status transitions, full task editing, task duplication, archive/restore actions, project deletion, project reporting, and real board/timeline planning views now exist; remaining work is dependencies, attachments, and richer planning automation.
- [ ] StepUp Documents: richer editing, threaded comments, share-token controls, share-link copy/open actions, version restore, document duplication, comment deletion, document deletion, export/download, activity timeline, and search depth now exist; remaining work is stronger public presentation, permissions depth, richer collaboration, and document automation.
- [ ] StepUp Tables: view presets, field filters, sortable slices, row duplication, row deletion, full selected-row editing, table reporting, table duplication, table deletion, CSV import, and JSON/CSV export now exist; remaining work is forms, generated APIs, stronger field types, calculated fields, and automation depth.
- [ ] StepUp Writer: summary metrics, status filtering, in-place editing, share-token control, review comments, export/download actions, document reporting, duplicate flow, comment deletion, and delete flow are in; remaining work is tracked changes, richer templates, and real collaboration depth.
- [ ] StepUp Sheet: formulas, workbook metadata editing, CSV import, CSV/JSON export, and chart-style numeric summaries now exist; remaining work is pivoting and deeper collaboration.
- [ ] StepUp Show: starter templates and HTML/TXT/JSON exports now exist alongside slide editing and presenter preview; remaining work is collaboration and AI deck flows.
- [ ] StepUp Sign: signer flows, recipient reminders, audit-style timeline, signature capture, request reporting, duplicate flow, and JSON/TXT export now exist; remaining work is template management and provider adapters.
- [ ] StepUp Notebook: reminders, public share links, search depth, note reporting, export/download, and delete flow now exist; remaining work is richer note types, stronger editing/reordering, and cross-app capture workflows.
- [ ] StepUp Todo: recurring tasks, reminders, list reporting, export/download, and delete flows now exist through the real API and workspace, including automatic next-occurrence generation on completion; remaining work is natural language parsing, calendar sync, and broader team views.
- [ ] StepUp Voice: tenant-scoped presets, generation jobs, status updates, report/export flows, duplicate/delete lifecycle actions, and browser-side dictation workspace now exist; remaining work is true model execution, file/media outputs, reusable workflow handoff, and deployment-time provider orchestration.
- [ ] StepUp Music: tenant-scoped projects, render jobs, status updates, project reporting, export flows, duplicate/delete lifecycle actions, and richer creative-direction workspace controls now exist; remaining work is true model execution, media outputs, reusable publishing workflows, and deployment-time provider orchestration.

### HR Apps (foundation exists — needs depth)
- [ ] StepUp HR Core: employee roster, lifecycle status controls, employee search, department/status filters, onboarding details, manager/location fields, org-chart reporting, workforce reporting, location mix visibility, employee delete, and roster CSV export now exist; remaining work is documents, lifecycle workflows, and tighter directory sync.
- [ ] StepUp Recruit: jobs, candidates, stage updates, interview scheduling, job-status controls, candidate intake, stage/status filtering, job reports, pipeline export, candidate delete, job duplicate/delete lifecycle actions now exist; remaining work is resume parsing, scorecards, offer workflows, and external sourcing sync.
- [ ] StepUp Attendance: attendance creation, status corrections, query/status filtering, absence follow-up leave creation, summary metrics, source-mix reporting, export downloads, and delete actions now exist; remaining work is shifts, regularization, QR/biometric integrations, and geofencing depth.
- [ ] StepUp Leave: policy creation, request creation, approval/reject/cancel actions, status filtering, annual-capacity visibility, report/export output, and delete actions now exist; remaining work is real balances, holiday calendars, entitlement rules, and payroll sync.
- [ ] StepUp Appraisals: cycle creation, review creation, review status progression, completion metrics, cycle filtering, cycle reports, rating-mix visibility, export downloads, cycle duplicate/delete actions, review delete actions, and pending-reset lifecycle control now exist; remaining work is goals, calibration, review templates, and richer reporting depth.
- [ ] StepUp Learning: courses, enrollments, level/status filters, progress updates, completion tracking, course reports, enrollment status-mix visibility, export downloads, course duplicate/delete actions, enrollment delete/drop actions now exist; remaining work is lessons, quizzes, certificates, assignments, and analytics depth.

### Admin Apps (not started)
- [ ] StepUp Timesheets
- [x] StepUp Timesheets foundation slice shipped locally
- [ ] StepUp Studio
- [x] StepUp Studio foundation slice shipped locally
- [ ] StepUp Studio: tenant-scoped app creation, status controls, detail editing, screen management, and data-source management now exist; remaining work is visual screen builder depth, reusable components, permissions matrixing, preview runtime, and deployment/publish workflows.
- [ ] StepUp Admin Console
- [x] StepUp Admin Console foundation slice shipped locally
- [ ] StepUp Admin Console: tenant overview, role/session/audit visibility, app rollout breakdown, session revocation, and user activation controls now exist; remaining work is policy controls, rollout actions, tenant diagnostics, alerts, and deeper operational automation.
- [x] StepUp Settings foundation slice shipped locally
- [ ] StepUp Settings: company profile, API keys, storage visibility, webhook creation, webhook pause/activate/test/delete controls, audit visibility, report/export output, and copy/open quality-of-life actions now exist; remaining work is deeper policy surfaces, environment profiles, secrets management, notification preferences, and stronger integration diagnostics.
- [x] StepUp Mobile App foundation slice shipped locally
- [ ] StepUp Mobile App: device registration, device status controls, notification visibility, notification read/unread/archive actions, device delete actions, report/export output, and action-link opening now exist; remaining work is push delivery adapters, install/update telemetry, release channels, crash/session diagnostics, and richer mobile settings sync.

### Marketing Apps (not started)
- [ ] StepUp Campaigns: tenant-scoped campaign drafts, message steps, list filtering/pagination, rollout state controls, audience sync, recipient delivery generation, open/click tracking endpoints, and campaign reporting are now in place; remaining work is true delivery job execution, richer personalization tokens, provider adapters, and deliverability depth.
- [x] StepUp SMS & WhatsApp Marketing foundation slice shipped locally
- [x] StepUp Social Media Manager foundation slice shipped locally
- [ ] StepUp Events
- [ ] StepUp Events: event list filtering/pagination, seat-aware registration handling, duplicate attendee protection, quick confirm/check-in/waitlist actions, ticket types, reminder batches, calendar export, and event analytics are now in place; remaining work is scanner-style check-in UX, outbound reminder delivery adapters, and deeper public ticketing/onsite flows.
- [ ] StepUp Webinar: tenant-scoped webinar CRUD, registration capture, session hosting/close flows, analytics, list filtering/pagination, host-side registration status controls, public registration pages, and LiveKit-backed host/attendee join-token flows are now in place; remaining work is reminder delivery, attendee-facing live playback UX, runtime attendance sync beyond check-in, and deeper analytics.
- [ ] StepUp Webinar: tenant-scoped webinar CRUD, registration capture, session hosting/close flows, analytics, list filtering/pagination, host-side registration status controls, public registration pages, LiveKit-backed host/attendee join-token flows, due-reminder dispatch, runtime attendance sync, and public watch-progress sync are now in place; remaining work is channel-specific reminder delivery adapters, richer attendee playback experience, deeper analytics, and fuller automation/reporting depth.
- [ ] StepUp Landing Page
- [x] StepUp Landing Page foundation slice shipped locally
- [ ] StepUp Landing Page: tenant-scoped page creation, search/status filtering, detail editing, block creation, readiness preview, conversion recommendations, publish actions, and preview/published path handling now exist; remaining work is visual editing, A/B experiments, live form capture, block reordering/removal, and production publishing depth.
- [ ] StepUp Page Sense
- [x] StepUp Page Sense foundation slice shipped locally
- [ ] StepUp Page Sense: tenant-scoped tracking projects, install snippet generation, detailed reporting, device/browser/country breakdowns, recent conversion and at-risk session insight, session editing, and quick conversion/duration actions now exist; remaining work is real client script ingestion, heatmaps, funnels, replay-style diagnostics, and experiment automation.

### Verification (owns communication/collab/HR/marketing)
- [ ] Verify every communication, collab, HR and marketing app passes: CRUD, pagination, filters, validation, tenant isolation, audit, realtime, background jobs, uploads, loading/error states, mobile responsiveness, i18n, Swagger.
  Mail, Chat, Meet, Leave, Calendar, Projects delete flows, Tables limits, HR duplicate-email handling, workspace error boundaries, and writer/sheet submit states have now had a real hardening pass. Remaining work is breadth across the rest of the lane, plus deeper end-to-end verification.


## 👨‍💻 Developer 3 — Support + Commerce + Verticals + Build/ATMA + Security

**Focus:** Customer-facing, industry verticals, platform builder, security

---

### Shipped foundation milestones
- [x] Foundation slice shipped for StepUp Space
- [x] StepUp Space now supports org chart, upcoming events, and event-to-feed publishing
- [x] StepUp Space now supports onboarding/community post templates and monetization planning surfaces
- [x] StepUp Space now supports richer media/link/poll/story publishing, visibility lanes, and community signal tracking
- [x] StepUp Space polls are now interactive with real vote capture in the live feed
- [x] StepUp Space now enforces supporter-only visibility lanes with moderator role controls
- [x] Foundation slice shipped for StepUp Pulse
- [x] StepUp Pulse now supports ATMA-backed text summaries and manager benchmark variance
- [x] StepUp Pulse now highlights manager leaders and at-risk follow-up groups
- [x] StepUp Pulse now exposes reusable templates, schedule health, question insights, and manager action recommendations
- [x] Foundation slice shipped for StepUp Desk
- [x] Public ticket status + CSAT loop shipped for StepUp Desk
- [x] StepUp Desk public ticket tracking now supports help-guided customer replies
- [x] StepUp Desk now supports API-backed routing recommendations and apply-in-place queue updates
- [x] StepUp Desk now supports one-click macro actions for first response, detail request, billing escalation, guide-led resolution, field handoff prep, and clean closure
- [x] StepUp Desk now supports tenant-owned routing policy rules that override fallback routing heuristics
- [x] Foundation slice shipped for StepUp Knowledge Base
- [x] StepUp Knowledge Base public help escalation now routes into the Desk public status loop
- [x] StepUp Knowledge Base now supports in-workspace article editing with SEO/public readiness cues
- [x] StepUp Knowledge Base now supports public category-aware search and URL-driven help browsing
- [x] Foundation slice shipped for StepUp Live Chat
- [x] StepUp Live Chat public conversations can now escalate directly into Desk with public ticket tracking
- [x] StepUp Live Chat now surfaces public self-serve vs continue-chat vs Desk recommendations
- [x] StepUp Live Chat now supports one-click recommended guide, follow-up, and routed escalation actions
- [x] StepUp Live Chat now supports direct bot sending for follow-up questions and KB handoff replies
- [x] StepUp Live Chat escalations now post ticket-tracking confirmations back into the chat thread
- [x] StepUp Live Chat now supports reusable bot actions and one-click execution of the recommended next step
- [x] StepUp Live Chat now supports claim/release ownership plus Mine, Unassigned, and Waiting queue views
- [x] Foundation slice shipped for StepUp Survey
- [x] Public survey response flow shipped for StepUp Survey
- [x] StepUp Survey now supports survey editing and embed config generation
- [x] StepUp Survey now surfaces operator follow-up guidance into Desk, Field Service, Pulse, and HR flows
- [x] StepUp Survey now supports API-backed templates, analytics, distribution tooling, and richer public follow-up payloads
- [x] StepUp Survey can now create real Desk follow-up tickets from survey responses
- [x] Foundation slice shipped for StepUp Field Service
- [x] Customer tracking + update delivery foundation shipped for StepUp Field Service
- [x] StepUp Field Service now supports technician summaries and structured parts usage
- [x] StepUp Field Service now exposes technician run sheets and quick execution status actions
- [x] StepUp Field Service now supports checkpoint-based technician execution capture for route progress
- [x] StepUp Field Service now exposes backend route-plan risk/recommendation views for dispatchers
- [x] StepUp Field Service now supports technician completion proof capture plus public customer confirmation
- [x] Foundation slice shipped for StepUp Build
- [x] Foundation slice shipped for StepUp Sites Runtime

### Social and Support Apps (foundation exists — needs depth)
- [ ] StepUp Space: stories, richer feed controls, org chart, events, onboarding posts, media/link/poll publishing, live poll voting, enforced supporter visibility lanes, and community monetization planning depth now exist; remaining work is real paid community flows, richer sponsor/supporter economics, and deeper member monetization/reporting.
- [ ] StepUp Pulse: scheduled surveys, manager benchmarking, templates, open-text AI summaries, question insights, schedule health, and analytics depth now exist; remaining work is persistent scheduling/delivery jobs and stronger automated follow-up execution.
- [ ] StepUp Desk: SLA flows, omnichannel inboxes, CSAT, KB suggestions, customer-facing status trails, contextual public help suggestions, public ticket replies, automations, routing recommendations, one-click operator macros, and tenant-owned routing policy rules now exist; remaining work is broader omnichannel execution depth.
- [ ] StepUp Knowledge Base: public help flows, feedback loops, not-helpful support escalation prompts, article version history/restores, in-workspace editing, and category-aware public search now exist; remaining work is branded public theming, richer search facets, deeper SEO, and automation polish.
- [ ] StepUp Live Chat: public widget config, public conversation intake, visitor identity persistence, transcript-driven KB suggestions, KB-backed reply draft generation, compact embed-mode widget rendering, public conversation continuity, recommendation-driven self-serve/continue-chat/Desk guidance, one-click routed actions, direct bot sending for recommended follow-ups and KB handoffs, reusable bot actions, one-click recommended-step execution, claim/release ownership, Mine/Unassigned/Waiting queue views, public ticket escalation, and in-thread ticket-tracking confirmations now exist; remaining work is branded theming polish and deeper live presence/capacity depth.
- [ ] StepUp Survey: public response links, reusable templates, embeds, edit flows, analytics, distribution tooling, support/HR follow-up guidance, and Desk follow-up ticket creation now exist; remaining work is persistent scheduling/delivery, broader automated follow-up actions, and webhook-grade public distribution polish.
- [ ] StepUp Field Service: dispatching, technician workflow, parts usage, customer updates, public tracking, run sheets, quick execution actions, checkpoint-based technician progress, dispatcher route-plan recommendations, technician completion proof capture, and public customer confirmation now exist; remaining work is richer geo/mobile execution capture and deeper route optimization.

### Build and ATMA (foundation exists — needs depth)
- [ ] StepUp Build: template registry, section registry, module registry, preview/publish runtime depth, and safer generation pipeline.
- [ ] StepUp Sites runtime: CMS depth, forms, navigation, SEO, domain publishing, and preview lifecycle.
- [ ] ATMA memory and knowledge layer: cross-app ingestion polish, retrieval quality, personalization depth, and safe action execution.

### Website and Commerce (not started)
- [ ] StepUp Website Builder
- [ ] StepUp Store
- [ ] StepUp Booking

### Security and IT (foundation exists â€” needs depth)
- [ ] StepUp Vault: encrypted secret storage, CRUD, and audit logging now exist; remaining work is sharing controls, reveal governance, and TOTP/credential workflow depth.
- [ ] StepUp Directory: tenant directory search, department/role filtering, org chart data, and CSV export now exist; remaining work is SCIM/SSO sync, richer profile data, and admin lifecycle depth.
- [ ] StepUp Assist: remote support session intake, attended/unattended modes, scheduling, session codes, and operator handling now exist; remaining work is actual remote-control transport, device diagnostics, and session recording depth.

### Developer Platform (not started)
- [ ] StepUp MCP Server

### Legal (not started)
- [ ] StepUp Contracts

### Unique Differentiators (not started)
- [ ] StepUp Pocket
- [ ] StepUp Connect
- [ ] StepUp Lens
- [ ] StepUp Browser

### Verticals — already started (needs depth)
- [ ] Gym Management: stronger portal, attendance depth, subscriptions, trainer schedules, and billing integration.
- [ ] School Management: admissions, fees, exams, parent portal, report cards, and communication depth.
- [ ] Clinic / Hospital Management: EMR, prescriptions, lab flow, billing, and portal depth.
- [ ] Hotel / PMS: housekeeping, check-in/out operations, invoicing, OTA sync, and deeper front-desk workflows.

### Verticals — not started
- [ ] Restaurant Management
- [ ] Real Estate CRM
- [ ] CA / Accounting Firm Management
- [ ] Salon & Spa Management
- [ ] Construction Project Management

### Verification (owns support/commerce/verticals/security)
- [ ] Verify every support, commerce, vertical, and security app passes: CRUD, pagination, filters, validation, tenant isolation, audit, realtime, background jobs, uploads, loading/error states, mobile responsiveness, i18n, Swagger.
- [ ] Verify cross-app flows end to end instead of per-page only.
- [ ] Replace every remaining `foundation` status with true complete status app by app.



## Summary Table

| Developer | Focus Area | Apps to Complete | Platform Modules |
|-----------|-----------|-----------------|-----------------|
| Dev 1 | Platform + Finance + Operations | ~15 apps | All infra (MinIO, BullMQ, RBAC, Swagger, i18n, etc.) |
| Dev 2 | Communication + Collab + HR + Marketing | ~26 apps | — |
| Dev 3 | Support + Commerce + Verticals + Security | ~25 apps | Build/ATMA runtime |

**Current tracked checklist progress: 175 / 278 complete**
**Estimated completion now: 62.9% done, 37.1% remaining**
