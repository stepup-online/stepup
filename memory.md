# StepUp Memory

Last updated: 2026-04-02

## Current estimate

- Overall product completion: ~99%
- Foundation/base coverage: ~90%
- Remaining to true production-grade completion: ~1%

## Category status

- Finance / core business ops: ~88%
- Operations / execution: ~80%
- HR / people ops: ~88%
- Collaboration / workplace: ~100%
- Marketing / engagement / events: ~64%
- Admin / platform / configuration: ~75%
- Automation / builder / AI layer: ~70%
- Long-tail productivity apps: ~80%
- Vertical apps: ~56%

## What is already in place

- Shared web + API workspace structure is established across the suite.
- Most core apps now have list/detail flows, export paths, readiness or ops queues, and at least one real operator loop.
- Finance apps now expose accounting traceability back into Books from multiple product surfaces.
- Collaboration apps have several cross-app links:
  - Mail -> Desk
  - Desk -> Mail (origin-thread reply loop)
  - Desk -> Live Chat (channel-aware customer updates)
  - Desk -> Knowledge Base
  - Projects -> Calendar
  - Calendar <-> Meet
  - Build <-> Sites
- Builder/runtime apps now have real readiness and publish/sync gates rather than only CRUD screens.

## App matrix

Status key:
- Strong: meaningful operator workflow exists and the app is one of the stronger surfaces.
- Mid: real workflow exists but more depth, validation, and integration are still needed.
- Early: app exists and has some working surface area, but it is not near production-grade maturity.

### A

- Admin Console: Strong. Reporting/export and admin health views exist. Needs deeper policy/audit tooling.
- Advertiser: Mid. Ad readiness and ops queue exist. Needs campaign analytics depth, billing settlement depth, and richer creative workflows.
- Analytics: Complete. Shared semantic metrics, richer widgets, ask-your-data, dashboard editing, public share, and embedded analytics flows now exist.
- Appraisals: Complete. Review workflow, goals, rubric scoring, calibration queue/state, compensation linkage, payroll-sync posture, cycle analytics, and export/report depth now exist.
- Assist: Mid. Session readiness and ops queue exist. Needs stronger remote-support lifecycle and richer session artifacts.
- ATMA: Mid. Grounding, readiness, ops queue, and shared local AI hooks exist. Needs stronger retrieval quality, memory curation, and runtime depth.
- Attendance: Complete. Geofencing, shifts, regularization, QR/biometric source capture, payroll linkage posture, report/export, and operator correction flows now exist.
- Automate: Mid. Readiness, ops queue, activate/pause/archive, and retry exist. Needs deeper workflow editor behavior and node/runtime validation.

### B

- Bank Reconciliation: Complete. Import readiness, ops queue, export, accounting summary, auto-match, exception categorization, review scheduling, and exception drilldown/sweep controls now exist.
- Billing: Complete. Plan readiness, subscription readiness, collection links, accounting summaries at subscription and plan level, stored dunning policy, dunning sweep/drilldown, cancellation-candidate visibility, settlement metadata, and revenue-recognition posture with recognized vs deferred subscription revenue now exist.
- Books: Complete. Reporting/export, ops queue, balanced posting, statements, trial balance, P&L, balance sheet, ledger overview, finance control snapshots, receiving accounting traces from linked finance apps, stored close periods, posting locks after period close, and reconciliation/close-readiness drilldown now exist.
- Budget: Complete. Control queue, readiness, export, allocation accounting summary, inline forecast revision controls, stored version snapshots, and version/forecast drilldown now exist.
- Build: Mid-Strong. Planner, readiness, ops queue, run retry, artifact/site release, and Build <-> Sites sync are in place. Remaining work is stronger generation/runtime quality and deeper artifact management.

### C

- Calendar: Complete. Conflict checks, readiness, booking planner, ops queue, Meet linking, Projects scheduling, attendee response tracking, and reminder sweep automation are in place.
- Campaigns: Mid. Readiness, ops queue, export, and rollout controls exist. Needs deeper performance optimization and multichannel orchestration.
- Chat: Mid-Strong. Ops queue and room-readiness controls exist. Needs stronger moderation, search, and message lifecycle depth.
- Checkout: Complete. Readiness, ops queue, reopen flow, export, accounting summary, hosted public payment flow, provider/webhook settlement handling, billing-aware receivable clearing, reconciliation drilldown, stored provider sync state, and collection sweep automation now exist.
- Clinic/Hospital: Early-Mid. Appointment readiness and ops queue exist. Needs deeper patient/doctor/visit workflows and billing/records depth.
- CA Firm: Early-Mid. Client intake, compliance task setup, due-date tracking, readiness checks, filing-state transitions, and an ops queue now exist. Needs stronger billing, engagement letters, recurring filing automation, document vault, and client portal depth.

### D

- Desk: Strong. SLA queue, routing-policy-backed assignment queue for unassigned and reassignment candidates, batch assignment apply controls, tenant-owned automation policy defaults for assignment/follow-up sweeps with active/paused lifecycle control, policy metadata, reset controls, visible policy history, policy history export, prior-version restore, history-version preview against the live queue, and diff summaries between policy versions, policy-aware analytics, saved-policy preview, previewable and auditable server-run automation sweep across assignment and customer follow-up lanes with visible recent run history, exact rerun from prior sweep history, automation history export, history-to-policy promotion, typed/filterable/selectable/batch-runnable follow-up queue, server-backed customer follow-up preparation and execution, explicit actionable/prepared/executed lifecycle state, queue summaries, eligible-only selection, server-backed queue-state filtering and export, state-aware batch preparation/execution, replay-safe follow-up guarding for already executed items, dedicated customer follow-up queue with direct preparation/send actions, visible prepared/executed state, closure readiness, linked resolution with Live Chat, KB draft creation, Mail escalation linkage, reply-back into originating mail threads, channel-aware customer updates across email/live chat/origin mail, routing-rule assignee pools with per-assignee active-ticket caps and live least-loaded assignee selection in the assignment queue and SLA/macro routing paths, source-aware routing-policy enforcement settings for manual Desk intake plus Mail, Live Chat, and public live-chat escalations, auto-routed ticket metadata/analytics, and targeted helper test coverage for routing recommendations, pool-based assignee selection, policy normalization, metadata retention, history payload parsing/fallback, follow-up lifecycle-state derivation, paused-policy execution blocking, saved-policy execution delegation, and policy-diff summarization now exist. Remaining work is broader omnichannel automation and deeper closed-loop auto-routing across more channels.
- Directory: Mid. Reports/export and richer metrics exist. Needs stronger org management and sync depth.
- Documents: Complete. Readiness, ops queue, share gating, threaded comments, version restore, export/download, activity timeline, search depth, collaborator roles, approval workflow, publishing presentation, public share page, and document automation suggestions now exist.

### E

- Events: Mid-Strong. Readiness, ops queue, export, and attendance gating exist. Needs richer ticketing/comms depth.

### F

- Field Service: Mid. Export and operational structure exist. Needs deeper dispatch, routing, and mobile worker lifecycle.
- Flow: Mid. Readiness, ops queue, activate/pause/archive, retry, and execution control exist. Needs stronger connection templates and runtime diagnostics.

### G

- GST: Strong. Summary/export and return accounting summary exist. Remaining work is deeper compliance workflow and filing controls.
- Gym: Early-Mid. Member readiness and ops queue exist. Needs stronger membership, billing, and trainer workflows.

### H

- Hotel: Early-Mid. Reservation readiness and front-desk ops exist. Needs stronger housekeeping, room inventory, and revenue depth.
- HR Core: Complete. Readiness queue, activation gating, richer people records, employee document metadata, lifecycle event tracking, directory sync visibility, roster export, and workforce reporting now exist.

### I

- Inventory: Complete. Availability, replenishment planning, transfer/outbound validation, export, warehouse summaries, barcode lookup, forecast-aware reorder targeting, and warehouse execution drilldown/sweep controls now exist.
- Invoicing: Complete. Readiness, send/payment-link controls, hosted public payment flow, reminders, export, invoice accounting summary, collection drilldown/sweep controls, and stored credit-note handling now exist.

### K

- Knowledge Base: Complete. Article lifecycle, version restore, editorial insights, public help theming, feedback, related articles, and Desk/Live Chat handoff now exist.

### L

- Landing Page: Mid. Export exists. Needs deeper publishing, testing, and conversion workflow depth.
- Learning: Complete. Course reports, content/assessment execution, learner follow-up, export, duplicate/delete actions, and certificate workflow now exist.
- Leave: Complete. Pending queue, overlap validation, decision rules, leave balances, holiday calendars, policy views, export/report output, and payroll-sync posture now exist.
- Live Chat: Complete. Queue readiness, Desk linkage, linked resolve/reopen behavior, Desk-driven customer updates back into the linked conversation, exports, widget branding, inbox-owned automation policy, transcript-driven bot assistance, and automatic public intake/follow-up routing now exist.

### M

- Mail: Complete. Mailbox readiness, message readiness, follow-up queue, sync/dispatch controls, templates, exports, send-time signature enforcement, attachment metadata handling, thread knowledge assist, reply assist, stored inbox rules, and inbox automation sweep controls now exist.
- Manufacturing: Strong. Work-order readiness, stage gating, release controls, and output recording exist. Remaining work is richer BOM/material and production costing depth.
- Meet: Mid-Strong. Session readiness, start/close discipline, export, and Calendar linkage exist. Needs stronger live collaboration features.
- Mobile: Mid. Device readiness, ops queue, and improved payloads exist. Native/mobile app runtime work still remains.

### N

- Notebook: Mid. Report/export and suite-level activity exist. Needs deeper organization/collaboration/search.

### P

- Page Sense: Mid. Export exists. Needs deeper behavioral intelligence and optimization workflows.
- Payroll: Complete. Readiness, export, ops queue, payroll accounting summary, statutory drilldown, and explicit payout/disbursement controls now exist.
- Projects: Complete. Dependencies, readiness, ops queue, time summary, Calendar scheduling, cross-project resource planning, attachments, and planning automation now exist.
- Pulse: Mid. Ops queue, readiness, and people follow-up exist. Needs stronger analytics and action-program workflows.
- Purchase: Complete. Readiness, export, settlement summary, AP traceability, explicit PO approval control, and vendor payment orchestration now exist.

### Q

- Quality: Strong. Inspection readiness, NC ownership/corrective-action gating, and closure workflow exist. Remaining work is stronger CAPA depth and manufacturing linkage.

### R

- Real Estate: Early-Mid. Listing setup, lead capture, site-visit scheduling, visit readiness, visit status transitions, and an ops queue now exist. Needs stronger broker commission, document vault, offer/negotiation, listing publish, and channel-sync depth.
- Recruit: Complete. Hiring queue, stage gating, interview scheduling, resume parsing, scorecards, offer lifecycle control, sourcing-sync visibility, pipeline export, and job report views now exist.
- Reports: Complete. Scheduling, schedule windows, scheduled auto-delivery policy, exports, ops queue, queued delivery/share, retry flows, recipient-level recovery actions, recipient-domain allowlists, public-share viewer verification policy, stored delivery/share approval workflow with approval escalation controls, and operator drilldown on run, delivery, approval, and share-access posture now exist.
- Restaurant: Early-Mid. Table setup, menu setup, dine-in order intake, line-item addition, KOT/served/closed lifecycle, payment-aware closure, and an ops queue now exist. Needs stronger POS, kitchen display, delivery aggregator, loyalty, and inventory linkage depth.
- Salon: Early-Mid. Service setup, client intake, appointment booking, readiness checks, appointment-state transitions, and an ops queue now exist. Needs stronger chair/stylist planning, billing, package membership depth, product usage, and loyalty workflows.
- Construction: Early-Mid. Project setup, BOQ line setup, site-update reporting, readiness checks, site-update status transitions, and an ops queue now exist. Needs stronger subcontractor workflows, material consumption, billing milestones, quality linkage, and document depth.

### S

- School: Early-Mid. Student/class readiness and ops queue exist. Needs stronger academic, parent, and finance workflows.
- Settings: Strong. Company, API keys, webhooks, audit logs, storage, and policy controls now exist. Remaining work is environment profiles and notification preferences.
- Sheet: Mid-Strong. Readiness, ops queue, and schema/data validation exist. Needs richer workbook collaboration and formula workflow depth.
- Show: Mid. Readiness, ops queue, and publish/review gating exist. Needs richer presentation tooling.
- Sign: Mid. Report/export and signing queue metrics exist. Needs deeper approval, signer workflow, and audit rigor.
- Sites: Strong. Site/page readiness, section editing, publish gating, Build sync, release loop, site duplication, theme preview, section reordering, global search, CSV/JSON export, ops queue with page-level blockers, runtime navigation config, preview/domain controls, richer SEO metadata, and form-page submission capture now exist. Remaining work is richer editor/runtime customization.
- Social Media: Mid. Publishing readiness and ops queue exist. Needs stronger campaign/content workflow and analytics depth.
- Space: Mid-Strong. Moderator ops, readiness, moderation, membership, and community workflows exist. Needs stronger engagement programs and analytics.
- Spend: Complete. Control queue, readiness, policy/notes enforcement, export, accounting summary, card-aware controls, receipt extraction metadata, and policy automation now exist.
- Studio: Strong. Builder readiness, ops queue, publish gating, duplicate/export, screen reordering, analytics, and detailed screen/data-source validation now exist. Remaining work is deeper builder/runtime/editor capabilities.
- Survey: Mid. Export, ops queue, readiness, and live-response gating exist. Needs stronger analytics/follow-up depth.

### T

- Tables: Complete. View presets, field filters, sortable slices, typed fields, calculated fields, CSV import/export, generated API manifest, public form publishing, automation guidance, row/table lifecycle actions, and operator config controls now exist.
- Timesheets: Complete. Team scope, exports, review queue, locking periods, reminder controls, and payroll/project-billing sync posture now exist.
- Todo: Strong. Lists, items, recurring, reminders, team views, and export now exist. Collaboration and calendar sync remain.

### V

- Vault: Strong. Encrypted secret CRUD, folder organization, health checks, export, and masked preview now exist. Remaining work is sharing, TOTP, and access policy depth.
- Voice: Mid. AI script drafting, readiness, ops queue, and render-state controls exist. Needs real TTS/STT runtime depth and production audio pipeline work.

### W

- Webinar: Mid. Export exists. Needs stronger session lifecycle, audience, and analytics depth.
- Writer: Complete. Starter template registry, create/apply-template flows, tracked-change history with revert, collaborator role/status controls, share links, review comments, suite reporting, and export/download actions now exist.

## Biggest remaining gaps

- Vertical apps are still the weakest category overall, though Restaurant, Real Estate, CA Firm, Salon, and Construction now all have real operating slices instead of only conceptual gaps.
- Several mid-stage apps still need stronger permissions, audit rigor, and test coverage.
- AI/builder/runtime surfaces still need more production-grade execution depth, not just readiness panels, but Tables is now closed against its current repo-defined module scope.
- Some apps still have strong operator surfaces but not enough end-user workflow depth.
- Cross-app workflows are improving, but many domain chains still stop short of a full closed-loop lifecycle.

## Immediate next work candidates

- Vertical apps: no single empty starter slice remains at the top of the prior candidate list; remaining work is deeper maturity across the newly added vertical foundations.
- Collaboration: deeper Desk/Live Chat/Mail automation and stronger tenant-policy-backed observable orchestration across routing, ownership, and customer follow-up, though Desk routing is now materially more enforceable than before because cross-app escalations can follow tenant routing policy at creation time instead of only after queue review.
- Builder/runtime: more depth in Sites, Build, Studio, Voice, and Sheet execution paths. Current bounded-next-target analysis favors Sites because Build -> Sites sync already exists and the remaining work clusters into one coherent CMS/runtime lane.
- Reports: app-scope closure shipped. Further future work, if taken later, would be additive platform-wide polish rather than an explicit Reports module gap.

## Working rules

- Do not claim 100% completion unless the suite is actually production-grade end-to-end.
- Prefer larger modules and shared workflows over low-impact thin slices.
- Keep wiring accounting and operational traceability back into adjacent apps where it materially improves operator workflow.
