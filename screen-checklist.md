# StepUp Screen-by-Screen Checklist

This is the product UI checklist for the full decided StepUp scope. It is intentionally screen-first.

Use this document to answer one question for every surface:
- What screens must exist?
- What must each screen contain?

## Shared Public and Platform Screens

### Main public site

- [x] Home `/`: hero, clear value proposition, primary CTA, app-suite explorer, category sections, customer proof, pricing teaser, security teaser, footer links.
- [x] Pricing `/pricing`: plan cards, feature comparison, billing frequency toggle, FAQ, enterprise CTA, compliance note.
- [x] About `/about`: company narrative, product philosophy, leadership or team block, hiring CTA, contact CTA.
- [x] Security `/security`: security posture, compliance claims, data handling summary, encryption/auth notes, contact for security review.
- [x] Contact `/contact`: inquiry form, sales/support paths, response expectations, office/contact details.
- [x] Docs `/docs`: product docs index, quick start, app references, API/platform docs, search.
- [x] Blog `/blog`: article list, filters or tags, featured story, article cards, subscribe CTA.
- [x] Careers `/careers`: open roles, values, hiring process, application CTA.
- [x] Partners `/partners`: partner program value, partner types, apply CTA, FAQ.
- [x] Press `/press`: boilerplate, press kit, announcements, contact info.
- [x] Privacy `/privacy`: policy content, effective date, contact/legal links.
- [x] Terms `/terms`: commercial/legal terms, acceptable use, contact/legal links.
- [x] Referrals `/referrals`: referral program summary, benefits, invite CTA, terms.

### Auth and onboarding

- [x] Login `/login`: email/password form, SSO options, forgot password, environment branding.
- [x] Signup `/signup`: workspace creation form, plan/start CTA, validation, trust copy.
- [x] Password reset: email capture, token verification, reset form, success state.
- [x] Invite acceptance: tenant/workspace context, account creation or sign-in, role preview.
- [x] First-run onboarding: workspace basics, company info, app selection, initial integrations, success handoff.

### Shared workspace shell

- [x] Workspace home `/workspace`: app launcher, priority metrics, cross-app activity, quick actions, pinned apps.
- [x] Global navigation shell: sidebar/top nav, tenant switcher, search/command surface, notifications, user menu.
- [x] Global search/results: app-aware results, recent items, keyboard access, empty state.
- [x] Global notifications/inbox: alerts, mentions, approvals, reminders, status changes.
- [x] Profile/preferences: profile fields, locale/timezone, notification settings, security/session actions.
- [x] Cross-app files/share surface: uploaded assets, linked records, recent exports, share links.

### Shared public utility surfaces

- [x] Help center index `/help`: categories, search, featured articles, support CTA.
- [x] Help article `/help/[slug]`: article content, metadata, related articles, feedback, escalation CTA.
- [x] Support portal `/support`: issue intake, ticket lookup, KB links, contact options.
- [x] Shared document/report/writer/public pages: branded public header, content body, metadata, access state, CTA back to StepUp.

## Communication Apps

### Mail

- [x] Mail landing: mailbox connectivity value, inbox preview, AI assist/value blocks, CTA to connect account.
- [x] Inbox screen: folders, filters, unread/snooze state, rule automation badges, follow-up queue.
- [x] Thread detail: full thread, reply/reply-all/forward, attachments, knowledge assist, audit or sync state.
- [x] Composer: recipients, subject/body, templates, signature, schedule/send controls, attachment upload.
- [x] Templates and rules: template list/editor, rule conditions, actions, automation run history, mailbox config.

### Chat

- [x] Chat landing: room types, security/realtime explanation, channel preview, CTA to open workspace.
- [x] Chat home: direct messages, channels, unread markers, search, pinned rooms.
- [x] Room screen: message stream, composer, attachments, reactions, participants, moderation tools.
- [x] Room settings: membership, roles, mute/archive, retention rules, room metadata.
- [x] Moderation/ops screen: flagged content, member issues, queue states, enforcement actions.

### Meet

- [x] Meet landing: meeting creation value, browser-native story, recording/transcript benefits, CTA.
- [x] Meeting scheduler: topic, participants, calendar link, agenda, permissions.
- [x] Live meeting room: video tiles, controls, chat/panel, screen share, hand raise, device settings.
- [x] Session summary: recording/transcript access, action items, attendance, follow-up links.
- [x] Meeting ops/settings: room readiness, device checks, policy settings, integration settings.

### Calendar

- [x] Calendar landing: scheduling value, availability and booking story, CTA.
- [x] Calendar home: day/week/month views, resource calendars, filters, quick create.
- [x] Event detail: agenda, attendees, status, linked Meet/Projects records, reminders, notes.
- [x] Booking/availability setup: working hours, buffers, booking types, conflict rules.
- [x] Reminder/ops queue: pending reminders, stale events, response posture, automation controls.

## Analytics and Reporting

### Analytics

- [x] Analytics landing: dashboard/BI value, semantic metrics story, CTA.
- [x] Dashboard index: dashboards list, ownership, filters, favorites, create action.
- [x] Dashboard editor: widgets, layout, metric picker, filters, preview, save/share.
- [x] Ask-your-data screen: prompt input, answer cards, suggested metrics, follow-up prompts.
- [x] Public/share/embed screen: shared dashboard preview, embed code, access controls.

### Reports

- [x] Reports landing: scheduled reporting value, export/share story, CTA.
- [x] Report definition list: templates, schedules, statuses, owners, quick actions.
- [x] Report builder/detail: parameters, output formats, recipients, delivery rules, approvals.
- [x] Run history: run timeline, delivery state, export/download, errors, retry.
- [x] Share and approvals ops: recipient verification, approval queue, escalation controls, public-share policy.

### Advertiser

- [x] Advertiser landing: ad operations and campaign-performance story, CTA.
- [x] Campaign dashboard: active campaigns, budgets, channel mix, status filters.
- [x] Campaign detail: creative sets, targeting, spend state, approvals, notes.
- [x] Creative and audience screen: assets, audience segments, channel mapping, publish state.
- [x] Advertiser ops screen: underperforming campaigns, billing settlement posture, export and pacing alerts.

## Finance Core

### Books

- [x] Books landing: accounting core value, statements and traceability overview, CTA.
- [x] Ledger home: accounts list, balances, recent journals, filters.
- [x] Journal entry screen: debit/credit lines, validation, posting state, references.
- [x] Financial statements: trial balance, P&L, balance sheet, cash or ledger summaries.
- [x] Close and controls screen: close periods, posting locks, reconciliation posture, ops queue.

### GST

- [x] GST landing: filing/compliance value, India-specific workflow summary, CTA.
- [x] GST dashboard: liability snapshot, filing calendar, reconciliation posture, warnings.
- [x] Invoice and tax data view: transaction list, mismatches, tax buckets, filters.
- [x] Return preparation screen: return type, draft data, adjustments, review gates.
- [x] Filing/reconciliation ops: filing readiness, exception queue, export package, portal adapter state.

### Invoicing

- [x] Invoicing landing: invoice-to-collection value, CTA.
- [x] Invoice list: statuses, ageing, customer filters, payment state, actions.
- [x] Invoice editor: customer, lines, tax, due dates, payment link options, preview/send.
- [x] Invoice detail: timeline, payments, reminders, credit notes, export/share.
- [x] Collections screen: reminder cadence, overdue queue, sweep actions, receivables posture.

### Payroll

- [x] Payroll landing: payroll and statutory value, CTA.
- [x] Payroll runs list: cycle status, headcount, payable totals, locks.
- [x] Payroll run detail: employees, earnings/deductions, errors, approvals, export.
- [x] Payslip and disbursement screen: payout method, references, remittance state, payslip outputs.
- [x] Statutory summary screen: statutory totals, due items, remittance posture, audit/export.

### Spend

- [x] Spend landing: card and reimbursement control story, CTA.
- [x] Spend queue: requests, policy state, card/reimbursement split, review filters.
- [x] Expense detail: receipt, extraction metadata, policy notes, accounting mapping.
- [x] Policy and controls screen: card controls, policy thresholds, approvers, automation.
- [x] Spend ops/analytics: violations, pending reviews, export, finance summaries.

### Budget

- [x] Budget landing: planning and variance value, CTA.
- [x] Budget list: periods, owners, lock state, totals, status.
- [x] Budget detail: allocations, forecast vs actual, variance, approvals, notes.
- [x] Revision/version screen: snapshots, compare versions, revise assumptions, restore.
- [x] Budget control screen: over-budget queue, alerts, export, accounting summary.

### Bank Reconciliation

- [x] Bank Recon landing: statement import and matching value, CTA.
- [x] Statement list: imported statements, period, account, status.
- [x] Reconciliation workspace: bank lines, matched entries, unmatched exceptions, filters.
- [x] Exception detail: category, confidence, due date, notes, review actions.
- [x] Review ops screen: exception queue, auto-match performance, export, close posture.

## Operations

### Inventory

- [x] Inventory landing: stock, warehouse, and reorder story, CTA.
- [x] Inventory catalog: items, variants, warehouse totals, filters, barcode lookup.
- [x] Item detail: stock ledger, reorder targets, forecast, transfers, attachments.
- [x] Warehouse operations: transfer, picking, packing, cycle count, adjustments.
- [x] Replenishment/ops screen: low stock queue, forecast-driven reorder list, execution drilldown.

### Purchase

- [x] Purchase landing: procurement and AP story, CTA.
- [x] PO list: statuses, vendors, due dates, approval state, filters.
- [x] PO detail/editor: lines, vendor terms, receipts, approvals, notes.
- [x] Bills and matching screen: GRN, 3-way match, discrepancies, payment state.
- [x] Vendor payment/ops screen: AP ageing, due payouts, approval queue, export.

### Manufacturing

- [x] Manufacturing landing: BOM and work-order story, CTA.
- [x] BOM and routing list: products, BOM versions, routing steps, readiness.
- [x] Work orders board: release state, stage progress, blockers, capacity signals.
- [x] Work order detail: materials, operations, quality gates, output capture.
- [x] Production ops screen: backlog, stage queue, costing posture, maintenance or exception items.

### Quality

- [x] Quality landing: inspections and CAPA story, CTA.
- [x] Inspection plans list: templates, triggers, statuses, assigned teams.
- [x] Inspection execution screen: checklist items, pass/fail capture, evidence, disposition.
- [x] Non-conformance detail: severity, owner, corrective action, closure state.
- [x] CAPA/quality ops screen: open NCs, overdue actions, trend summary, export.

## HR and People

### HR Core

- [x] HR landing: employee master and lifecycle value, CTA.
- [x] Employee directory: people list, org filters, status, quick actions.
- [x] Employee profile: personal/job data, documents, lifecycle events, manager chain.
- [x] Org/admin screen: departments, designations, roster, sync posture.
- [x] HR reports/readiness screen: missing data, lifecycle queue, export, compliance posture.

### Recruit

- [x] Recruit landing: hiring pipeline value, CTA.
- [x] Jobs and pipeline list: open roles, candidate counts, stage summary, sourcing channels.
- [x] Candidate detail: resume, parsed data, scorecards, interview timeline, feedback.
- [x] Interview and offer screen: schedules, panel feedback, offer generation, approvals.
- [x] Hiring ops/reporting: bottlenecks, pending feedback, sourcing sync, export.

### Attendance

- [x] Attendance landing: capture modes and compliance value, CTA.
- [x] Attendance dashboard: today status, late/missed punches, shift coverage, filters.
- [x] Attendance records screen: clock events, source, location/geofence, regularization state.
- [x] Shift and policy screen: shifts, geofence setup, QR/device settings, rules.
- [x] Corrections/ops screen: regularization queue, anomalies, export, payroll sync posture.

### Leave

- [x] Leave landing: leave policy and balances story, CTA.
- [x] Leave dashboard: balances, pending requests, holiday view, team calendar.
- [x] Request detail: dates, policy impact, overlaps, approval history, notes.
- [x] Policy and holiday screen: leave types, accruals, holiday calendars, rules.
- [x] Leave ops/reporting: pending approvals, conflict queue, payroll sync, exports.

### Appraisals

- [x] Appraisals landing: performance cycle story, CTA.
- [x] Review cycle list: cycles, states, calibration posture, due dates.
- [x] Review form/detail: goals, rubric, feedback, ratings, development notes.
- [x] Calibration screen: manager comparisons, outliers, compensation linkage.
- [x] Cycle analytics/export: completion, score distribution, compensation sync posture.

### Learning

- [x] Learning landing: LMS value, CTA.
- [x] Course catalog: courses, progress, assignments, categories, create action.
- [x] Course detail: lessons, quizzes, assignments, completion rules, certificate posture.
- [x] Learner execution screen: lesson player, quiz attempt, assignment upload, progress.
- [x] Learning ops/reporting: overdue learners, completions, certificates, exports.

## Support

### Desk

- [x] Desk landing: omnichannel support story, CTA.
- [x] Ticket queue: inboxes, SLA state, ownership, priorities, filters.
- [x] Ticket detail: timeline, customer context, replies, linked channels, macros.
- [x] Follow-up and assignment ops: assignment queue, follow-up queue, automation sweep, history.
- [x] Desk policy/settings: routing rules, assignment pools, SLA policy, automation defaults, audit/history.

### Knowledge Base

- [x] KB landing: public/internal knowledge value, CTA.
- [x] Article list: drafts, published articles, categories, search, featured articles.
- [x] Article editor: body, SEO, taxonomy, comments, version history, restore.
- [x] Public help center: themed index, article pages, feedback, escalation CTA.
- [x] Editorial insights/ops: stale articles, feedback trends, KB-to-Desk linkage.

### Live Chat

- [x] Live Chat landing: embedded site chat story, CTA.
- [x] Inbox list: conversations, queue state, visitor context, routing badges.
- [x] Conversation detail: transcript, bot assist, reply composer, Desk linkage.
- [x] Widget/inbox settings: branding, automation mode, hours, routing rules.
- [x] Chat ops screen: unresolved queue, escalation state, transcript export, reopen/resolve controls.

### Field Service

- [x] Field Service landing: dispatch and mobile execution value, CTA.
- [x] Work order board: assignment state, schedules, territory or route filters.
- [x] Dispatch screen: technician calendar, route planning, customer updates, conflicts.
- [x] Work order detail: tasks, parts, proof, notes, signatures, closure state.
- [x] Field ops screen: unassigned work, overdue visits, parts usage, mobile completion posture.

### Survey

- [x] Survey landing: reusable survey and analytics story, CTA.
- [x] Survey list: templates, live surveys, status, response totals.
- [x] Survey builder: questions, logic, templates, targeting, embeds.
- [x] Response view: answer feed, segmentation, response details, export.
- [x] Survey ops/analytics: low-response alerts, follow-up recommendations, trend summaries.

## Marketing

### Campaigns

- [x] Campaigns landing: audience and sequence story, CTA.
- [x] Campaign list: status, audience, sequence stage, delivery totals, filters.
- [x] Campaign editor: audience, content, schedule, compliance settings, preview.
- [x] Audience/list screen: segments, imports, exclusions, growth metrics.
- [x] Performance/ops screen: opens/clicks/conversions, deliverability, paused failures, resend actions.

### SMS & WhatsApp

- [x] SMS/WhatsApp landing: India messaging/compliance story, CTA.
- [x] Template list: approved templates, DLT state, category, usage.
- [x] Campaign/send screen: audience, template, timing window, compliance warnings.
- [x] Delivery detail: message status, gateway response, conversation handoff, costs.
- [x] Messaging ops screen: delivery failures, template issues, compliance queue, analytics.

### Social Media

- [x] Social landing: scheduling and engagement story, CTA.
- [x] Content calendar: scheduled posts, channels, gaps, quick create.
- [x] Post composer: copy, media, approvals, schedule, previews by network.
- [x] Engagement inbox: comments/messages, assigned responses, status, linked desk actions.
- [x] Social analytics: reach, engagement, content performance, campaign grouping.

### Events

- [x] Events landing: event operations and registrations story, CTA.
- [x] Event list: statuses, registrations, dates, venues, filters.
- [x] Event setup/detail: agenda, speakers, registration form, reminders, ticketing state.
- [x] Registration/attendee screen: attendee records, check-in, communication state, export.
- [x] Event ops screen: readiness queue, reminder status, post-event analytics, follow-up.

## Website and Commerce

### Website Builder

- [x] Website Builder landing: visual site builder story, CTA.
- [x] Site/page index: sites, pages, draft/live state, themes, publish state.
- [x] Page builder: sections, block library, layout controls, SEO panel, preview.
- [x] Theme/settings screen: fonts, colors, nav/footer, domain, forms.
- [x] Publish/release screen: readiness, deployment history, rollback, build status.

### Sites

- [x] Sites landing: hosted sites and release-management story, CTA.
- [x] Site list: sites, domains, release status, environments, owners.
- [x] Site detail: pages, sections, navigation, SEO, release notes, preview.
- [x] Publish pipeline screen: readiness, build linkage, releases, rollback, domain status.
- [x] Site ops screen: broken pages, stale drafts, build failures, performance and runtime posture.

### Store

- [x] Store landing: catalog-to-fulfillment story, CTA.
- [x] Catalog screen: products, categories, pricing, stock state, publish status.
- [x] Product detail/editor: media, variants, inventory, SEO, reviews.
- [x] Orders screen: order queue, payment state, shipping, returns, customer details.
- [x] Commerce ops screen: fulfillment backlog, abandoned carts, returns, sales analytics.

### Booking

- [x] Booking landing: appointment booking and payment story, CTA.
- [x] Service/slot catalog: services, staff, availability, filters, booking CTA.
- [x] Booking flow: slot picker, customer details, payment, confirmation.
- [x] Booking detail: appointment state, reminders, notes, reschedule/cancel actions.
- [x] Booking admin/ops: availability rules, no-show queue, payment status, calendar sync.

## Projects and Knowledge Work

### Projects

- [x] Projects landing: execution and planning value, CTA.
- [x] Portfolio/project list: projects, status, owners, dates, resource pressure.
- [x] Project detail: task views, dependencies, attachments, timeline, metrics.
- [x] Task detail: assignee, status, due date, comments, linked records, time.
- [x] Planning and ops screen: resource plan, automation suggestions, overdue queue, reports.

### Timesheets

- [x] Timesheets landing: time tracking and approvals value, CTA.
- [x] Time entry list: personal/team entries, timers, billable state, filters.
- [x] Entry detail/editor: project, task, duration, notes, approval state.
- [x] Approval screen: reviewer queue, lock periods, reminders, payroll/billing posture.
- [x] Timesheet reports: summaries, billable vs non-billable, export, anomalies.

### Documents

- [x] Documents landing: doc/wiki and collaboration story, CTA.
- [x] Document tree/list: nested pages, filters, search, shared state, create actions.
- [x] Document editor: body, threaded comments, versioning, collaborator roles, approvals.
- [x] Public/share screen: branded public presentation, access mode, content, metadata.
- [x] Document ops screen: readiness, stale/review queue, automation suggestions, activity.

## Automation and Builder

### Automate

- [x] Automate landing: advanced orchestration story, CTA.
- [x] Workflow list: active/paused workflows, owners, recent runs, health.
- [x] Workflow builder: nodes, edges, conditions, mappings, validation, debug.
- [x] Run history/detail: execution graph, logs, retries, payloads, errors.
- [x] Governance screen: templates, approvals, permissions, environment/config state.

### Studio

- [x] Studio landing: low-code app builder story, CTA.
- [x] App list: generated apps, status, owners, deploy state.
- [x] Screen builder: layout, components, bindings, actions, preview.
- [x] Data and permissions screen: sources, queries, roles, rules, env config.
- [x] Publish/runtime screen: preview, release notes, issues, deployment state.

### Tables

- [x] Tables landing: Airtable-like database app story, CTA.
- [x] Base/table list: tables, records, views, schema status, create actions.
- [x] Table view: rows, filters, sorts, presets, quick edits, duplicate/delete.
- [x] Record detail/form: field editor, attachments, linked records, history.
- [x] Schema/admin screen: field types, relations, calculated fields, imports/exports, generated API posture.

## Verticals

### School

- [x] School landing: school OS story, CTA.
- [x] Student and class dashboard: student counts, attendance, fee posture, notices.
- [x] Student detail: profile, classes, attendance, fees, parent links.
- [x] Academic operations: timetable, exams, results, teacher actions, communication.
- [x] School admin/ops: admissions, fee queue, attendance exceptions, parent portal posture.

### Clinic / Hospital

- [x] Clinic landing: patient and appointment operations story, CTA.
- [x] Patient and appointment dashboard: appointments, queue, doctor load, billing flags.
- [x] Patient detail: demographics, visits, notes, prescriptions, documents.
- [x] Visit/consultation screen: appointment state, doctor notes, orders, follow-up.
- [x] Clinical ops screen: queues, lab/pharmacy/billing readiness, exceptions.

### Hotel

- [x] Hotel landing: reservation and front-desk story, CTA.
- [x] Reservation board: arrivals, departures, room state, occupancy, filters.
- [x] Reservation detail: guest info, room assignment, charges, check-in/out state.
- [x] Front desk/housekeeping screen: room status, cleaning queue, incidents, service requests.
- [x] Revenue and ops screen: OTA sync posture, billing, no-shows, occupancy analytics.

### Restaurant

- [x] Restaurant landing: POS and table operations story, CTA.
- [x] Table and service dashboard: table map, statuses, open orders, rush indicators.
- [x] Order screen: menu, modifiers, line items, KOT state, payment posture.
- [x] Kitchen/service screen: KOT queue, served state, delays, station routing.
- [x] Restaurant ops screen: billing summary, cancelled/void items, delivery and loyalty posture.

### Real Estate

- [x] Real Estate landing: listing and lead workflow story, CTA.
- [x] Listings and lead dashboard: active listings, lead pipeline, site visits, status.
- [x] Listing detail: media, specs, availability, documents, publish state.
- [x] Lead and visit screen: lead profile, source, interactions, scheduled visits, follow-up.
- [x] Real-estate ops screen: broker tasks, offer/negotiation posture, commission and docs queue.

### CA Firm

- [x] CA Firm landing: compliance operations story, CTA.
- [x] Client dashboard: clients, due filings, risk flags, statuses.
- [x] Client detail: profile, compliance tasks, deadlines, documents, notes.
- [x] Filing task screen: task details, readiness, assignee, submission state.
- [x] Firm ops screen: overdue work, recurring compliance schedule, billing and portal posture.

### Salon

- [x] Salon landing: appointments, memberships, and stylist ops story, CTA.
- [x] Booking dashboard: today's bookings, staff load, no-shows, status.
- [x] Client detail: profile, service history, packages, preferences, notes.
- [x] Appointment/service screen: booked service, staff assignment, bill state, product use.
- [x] Salon ops screen: stylist planning, package utilization, product usage, loyalty posture.

### Construction

- [x] Construction landing: project and site execution story, CTA.
- [x] Project dashboard: active sites, milestone posture, BOQ progress, blockers.
- [x] Project/site detail: BOQ lines, updates, assignees, attachments, statuses.
- [x] Site update screen: progress notes, materials, quality issues, photos/documents.
- [x] Construction ops screen: subcontractor queue, milestone billing posture, material and quality exceptions.

### Gym

- [x] Gym landing: memberships and member operations story, CTA.
- [x] Member dashboard: active members, renewals due, check-ins, trainer load.
- [x] Member detail: plan, attendance, billing, goals, trainer notes.
- [x] Check-in and plan screen: visit capture, membership actions, payment state.
- [x] Gym ops screen: renewals, billing exceptions, trainer schedules, member engagement posture.

## Admin and Tenant Control

### Admin Console

- [x] Admin Console landing: super-admin control plane story, CTA.
- [x] Tenant list: tenant status, plans, health, usage, search/filter.
- [x] Tenant detail: plan, health, flags, usage, billing, impersonation actions.
- [x] Platform health screen: jobs, queues, incidents, release or environment posture.
- [x] Governance/reporting screen: audits, exports, risky tenants, operational controls.

### Settings

- [x] Settings landing: tenant configuration center story, CTA.
- [x] Company profile screen: company data, branding, contact, tax basics.
- [x] Roles and permissions: roles, members, grants, invites, security notes.
- [x] Integrations/API/webhooks screen: connectors, tokens, keys, webhook events, status.
- [x] Audit/config screen: audit logs, config history, environment posture.

### Mobile

- [x] Mobile landing: mobile command-center story, CTA.
- [x] Device list: devices, versions, last seen, push state, platform filters.
- [x] Device detail: sessions, permissions, notifications, sync posture.
- [x] Mobile critical actions screen: app shortcuts to key workflows, offline indicators.
- [x] Mobile ops screen: device health, push delivery posture, rollout/update status.

## Social and Security

### Space

- [x] Space landing: community/social network story, CTA.
- [x] Feed/home: posts, reactions, comments, spaces, announcements.
- [x] Space detail: members, pinned content, moderation, events, monetization hooks.
- [x] Post detail/composer: rich media, comments, reactions, moderation actions.
- [x] Moderation/analytics screen: reports, policy actions, engagement summary.

### Pulse

- [x] Pulse landing: engagement and survey story, CTA.
- [x] Pulse campaign list: surveys, send schedules, anonymity settings, response totals.
- [x] Pulse builder/detail: questions, audiences, cadence, schedule, preview.
- [x] Response insights screen: eNPS/trends, themes, segmentation, action prompts.
- [x] Pulse ops screen: low response, follow-up actions, trend warnings, exports.

### Vault

- [x] Vault landing: zero-knowledge credential story, CTA.
- [x] Vault list: items, folders, health states, sharing flags.
- [x] Vault item detail: fields, attachments, TOTP, sharing, audit visibility.
- [x] Security health screen: weak/reused passwords, missing MFA, exposure posture.
- [x] Vault policy/audit screen: access logs, sharing rules, rotation actions.

### Directory

- [x] Directory landing: identity and SSO story, CTA.
- [x] User directory: users, groups, statuses, search, quick actions.
- [x] Identity detail: sessions, MFA state, apps, policies, lifecycle events.
- [x] SSO and provisioning screen: OIDC/SAML, SCIM, app config, sync posture.
- [x] Policy ops screen: risky sessions, lifecycle queue, access reviews, exports.

### Assist

- [x] Assist landing: remote support and session story, CTA.
- [x] Session queue: active/pending sessions, owners, customer/device context.
- [x] Session detail: controls, recording state, transfer, chat, audit notes.
- [x] Device/asset screen: supported devices, unattended hosts, software posture.
- [x] Assist ops screen: recording retention, unresolved sessions, SLA or quality follow-up.

### ATMA

- [x] ATMA landing: AI memory, retrieval, and grounded assistant story, CTA.
- [x] Knowledge and memory screen: memories, sources, freshness, confidence, curation actions.
- [x] Prompt and response workspace: prompt input, grounded answer, cited context, follow-up actions.
- [x] Retrieval/debug screen: source hits, ranking, grounding state, rejected evidence, tuning controls.
- [x] ATMA ops screen: stale memory queue, ingestion health, quality posture, model/runtime settings.

## Finance Extras and Marketing Extras

### Checkout

- [x] Checkout landing: payment page builder story, CTA.
- [x] Payment page list: pages, status, collections, expiry, filters.
- [x] Payment page editor: branding, fields, pricing, tax/receipt rules, publish.
- [x] Public checkout page: branded payment form, custom fields, receipts, success state.
- [x] Checkout ops screen: reconciliation, expired links, follow-up queue, provider sync state.

### Billing

- [x] Billing landing: subscription billing and revenue story, CTA.
- [x] Plans screen: plan list, pricing, features, active subscribers, actions.
- [x] Subscription screen: subscriber detail, lifecycle, invoices, dunning, usage.
- [x] Revenue metrics screen: MRR/ARR, churn, collections, deferred vs recognized.
- [x] Billing ops screen: dunning queue, cancellation risk, settlement and sync posture.

### Webinar

- [x] Webinar landing: webinar funnel and live session story, CTA.
- [x] Webinar list: upcoming/live/on-demand webinars, registration totals, statuses.
- [x] Webinar setup/detail: registration form, presenters, agenda, reminder settings.
- [x] Live webinar screen: host controls, attendee mode, Q&A, polls, chat.
- [x] Webinar analytics/ops: attendance, engagement, replay stats, follow-up actions.

### Landing Page

- [x] Landing Page product landing: AI landing-page builder story, CTA.
- [x] Landing page list: drafts/live pages, experiments, leads, owners.
- [x] Page builder: sections, copy, forms, experiments, preview.
- [x] Lead capture/public page: branded public landing, forms, variants, CTA flow.
- [x] CRO/ops screen: conversions, experiments, content issues, lead quality posture.

### Page Sense

- [x] Page Sense landing: CRO analytics story, CTA.
- [x] Tracking setup screen: script install, sites, status, health.
- [x] Heatmaps and replay index: pages, sessions, filters, traffic summaries.
- [x] Funnel/insights screen: drop-off points, experiments, recommendations, comparisons.
- [x] Optimization ops screen: issue queue, winning variants, analyst notes, export.

## Collaboration Extras

### Writer

- [x] Writer landing: collaborative word processor story, CTA.
- [x] Document list: drafts, shared docs, templates, recents, filters.
- [x] Editor screen: page canvas, comments, review, export, share controls.
- [x] Review screen: tracked changes, reviewer notes, approvals, compare versions.
- [x] Writer ops/template screen: templates, exports, collaboration posture, publishing/share state.

### Sheet

- [x] Sheet landing: collaborative spreadsheet story, CTA.
- [x] Workbook list: files, recents, shared status, templates.
- [x] Workbook screen: grid, formulas, charts, filters, comments, data connections.
- [x] Analysis screen: pivots, charts, summaries, imports, linked data.
- [x] Collaboration/export screen: permissions, comments, versions, exports, publishing.

### Show

- [x] Show landing: presentation builder story, CTA.
- [x] Deck list: decks, templates, statuses, shares, recents.
- [x] Slide editor: slide canvas, block tools, theme, notes, media, AI assist.
- [x] Present/review screen: presenter mode, comments, review states, exports.
- [x] Template/publish screen: templates, branding, share/publish, version state.

### Sign

- [x] Sign landing: e-sign workflow story, CTA.
- [x] Request list: pending/completed/declined requests, filters, owners.
- [x] Template/document prep: upload, fields, signer roles, sequence, reminders.
- [x] Signer experience: branded signing screen, validation, consent, completion.
- [x] Audit/compliance screen: audit trail, reminders, provider state, exports.

### Notebook

- [x] Notebook landing: note capture story, CTA.
- [x] Note list: cards, tags, notebooks, reminders, recents.
- [x] Note detail/editor: rich note types, attachments, links, summary, reminder.
- [x] Search and organization screen: saved searches, filters, notebooks, pinning.
- [x] Notebook review screen: reminders due, recent edits, export/share posture.

### Todo

- [x] Todo landing: task capture and personal workflow story, CTA.
- [x] Task list: today, upcoming, recurring, shared lists, priorities.
- [x] Task detail: notes, due date, recurrence, linked records, reminders.
- [x] Planning screen: my day, calendar sync, grouping, quick capture.
- [x] Todo review screen: overdue tasks, completion trends, reminders, exports.

### Voice

- [x] Voice landing: work voice platform story, CTA.
- [x] Voice project list: scripts, renders, presets, statuses.
- [x] Dictation/generation workspace: input, transcript or script, model/preset controls, preview.
- [x] Render detail: audio versions, metadata, export, share state.
- [x] Voice ops screen: queue, failures, provider state, asset history, runtime posture.

### Music

- [x] Music landing: prompt-to-track generation story, CTA.
- [x] Track/project list: concepts, renders, status, moods, genres.
- [x] Music generation workspace: prompt, genre, mood, lyrics ideas, arrangement controls.
- [x] Track detail: versions, playback, metadata, export/share actions.
- [x] Music ops screen: render queue, failures, model state, asset history.

## Developer Platform, Legal, and Unique Apps

### Build

- [x] Build landing: AI app generation platform story, CTA.
- [x] Prompt intake screen: app idea, mode, outputs, constraints, starter pack choice.
- [x] Planner/generation screen: plan steps, generated artifacts, preview status, logs.
- [x] Preview/test screen: running preview, checks, issues, suggested fixes.
- [x] Deploy/publish screen: targets, credentials, releases, marketplace submission posture.

### MCP Server

- [x] MCP Server landing: StepUp-as-tools story, CTA.
- [x] Tool registry screen: available tools, categories, tenant scope, enabled state.
- [x] Auth and permissions screen: tenant auth, scopes, keys, rate limits.
- [x] Tool invocation logs: recent calls, outcomes, latency, actor, payload summary.
- [x] MCP admin screen: audits, environment health, policy state, docs/examples.

### Flow

- [x] Flow landing: simple integrations story, CTA.
- [x] Flow list: active flows, triggers, owners, health, templates.
- [x] Trigger-action builder: trigger, action chain, mappings, test run, validation.
- [x] Execution log screen: runs, failures, payloads, retries, webhook events.
- [x] Connector/template screen: connector setup, template gallery, runtime config.

### Contracts

- [x] Contracts landing: contract lifecycle story, CTA.
- [x] Contract list: drafts, reviews, signatures, expiries, statuses.
- [x] Contract editor/detail: clauses, parties, approvals, comments, versioning.
- [x] Approval/signature screen: approvers, signer queue, reminders, provider state.
- [x] Contract ops screen: renewals, risky clauses, obligations, exports/audit.

### Pocket

- [x] Pocket landing: founder daily business score story, CTA.
- [x] Pocket home: single-screen score, alerts, daily digest, action cards.
- [x] Detail drilldown: revenue, support, ops, HR, custom risk cards.
- [x] Brief/history screen: daily briefs, prior actions, trends, follow-up status.
- [x] Pocket settings screen: role views, notification channel, thresholds, summary rules.

### Connect

- [x] Connect landing: ONDC integration story, CTA.
- [x] Catalog sync screen: products, sync state, errors, publish controls.
- [x] Order queue: ONDC orders, statuses, fulfillment state, customer details.
- [x] Fulfillment detail: shipments, invoices, returns, exceptions, channel notes.
- [x] Connect ops screen: channel health, reconciliation, sync failures, analytics.

### Lens

- [x] Lens landing: AR assistance story, CTA.
- [x] Session list: active/recent AR sessions, owners, device context.
- [x] Live AR session: camera view, annotations, object hints, recording controls.
- [x] Session review screen: replay, captured media, notes, linked support records.
- [x] Lens ops screen: device compatibility, recording storage, model/runtime posture.

### Browser

- [x] Browser landing: secure workspace browser story, CTA.
- [x] Browser workspace home: profiles, workspaces, quick links, AI sidebar prompt.
- [x] Policy screen: profile rules, site controls, isolation settings, extensions.
- [x] Session and activity view: active profiles, tabs/sessions, risk or audit events.
- [x] Browser admin screen: policy rollouts, incidents, device posture, usage analytics.
