# StepUp Screen-by-Screen Checklist

This is the product UI checklist for the full decided StepUp scope. It is intentionally screen-first.

Use this document to answer one question for every surface:
- What screens must exist?
- What must each screen contain?

## Shared Public and Platform Screens

### Main public site

- [ ] Home `/`: hero, clear value proposition, primary CTA, app-suite explorer, category sections, customer proof, pricing teaser, security teaser, footer links.
- [ ] Pricing `/pricing`: plan cards, feature comparison, billing frequency toggle, FAQ, enterprise CTA, compliance note.
- [ ] About `/about`: company narrative, product philosophy, leadership or team block, hiring CTA, contact CTA.
- [ ] Security `/security`: security posture, compliance claims, data handling summary, encryption/auth notes, contact for security review.
- [ ] Contact `/contact`: inquiry form, sales/support paths, response expectations, office/contact details.
- [ ] Docs `/docs`: product docs index, quick start, app references, API/platform docs, search.
- [ ] Blog `/blog`: article list, filters or tags, featured story, article cards, subscribe CTA.
- [ ] Careers `/careers`: open roles, values, hiring process, application CTA.
- [ ] Partners `/partners`: partner program value, partner types, apply CTA, FAQ.
- [ ] Press `/press`: boilerplate, press kit, announcements, contact info.
- [ ] Privacy `/privacy`: policy content, effective date, contact/legal links.
- [ ] Terms `/terms`: commercial/legal terms, acceptable use, contact/legal links.
- [ ] Referrals `/referrals`: referral program summary, benefits, invite CTA, terms.

### Auth and onboarding

- [ ] Login `/login`: email/password form, SSO options, forgot password, environment branding.
- [ ] Signup `/signup`: workspace creation form, plan/start CTA, validation, trust copy.
- [ ] Password reset: email capture, token verification, reset form, success state.
- [ ] Invite acceptance: tenant/workspace context, account creation or sign-in, role preview.
- [ ] First-run onboarding: workspace basics, company info, app selection, initial integrations, success handoff.

### Shared workspace shell

- [ ] Workspace home `/workspace`: app launcher, priority metrics, cross-app activity, quick actions, pinned apps.
- [ ] Global navigation shell: sidebar/top nav, tenant switcher, search/command surface, notifications, user menu.
- [ ] Global search/results: app-aware results, recent items, keyboard access, empty state.
- [ ] Global notifications/inbox: alerts, mentions, approvals, reminders, status changes.
- [ ] Profile/preferences: profile fields, locale/timezone, notification settings, security/session actions.
- [ ] Cross-app files/share surface: uploaded assets, linked records, recent exports, share links.

### Shared public utility surfaces

- [ ] Help center index `/help`: categories, search, featured articles, support CTA.
- [ ] Help article `/help/[slug]`: article content, metadata, related articles, feedback, escalation CTA.
- [ ] Support portal `/support`: issue intake, ticket lookup, KB links, contact options.
- [ ] Shared document/report/writer/public pages: branded public header, content body, metadata, access state, CTA back to StepUp.

## Communication Apps

### Mail

- [ ] Mail landing: mailbox connectivity value, inbox preview, AI assist/value blocks, CTA to connect account.
- [ ] Inbox screen: folders, filters, unread/snooze state, rule automation badges, follow-up queue.
- [ ] Thread detail: full thread, reply/reply-all/forward, attachments, knowledge assist, audit or sync state.
- [ ] Composer: recipients, subject/body, templates, signature, schedule/send controls, attachment upload.
- [ ] Templates and rules: template list/editor, rule conditions, actions, automation run history, mailbox config.

### Chat

- [ ] Chat landing: room types, security/realtime explanation, channel preview, CTA to open workspace.
- [ ] Chat home: direct messages, channels, unread markers, search, pinned rooms.
- [ ] Room screen: message stream, composer, attachments, reactions, participants, moderation tools.
- [ ] Room settings: membership, roles, mute/archive, retention rules, room metadata.
- [ ] Moderation/ops screen: flagged content, member issues, queue states, enforcement actions.

### Meet

- [ ] Meet landing: meeting creation value, browser-native story, recording/transcript benefits, CTA.
- [ ] Meeting scheduler: topic, participants, calendar link, agenda, permissions.
- [ ] Live meeting room: video tiles, controls, chat/panel, screen share, hand raise, device settings.
- [ ] Session summary: recording/transcript access, action items, attendance, follow-up links.
- [ ] Meeting ops/settings: room readiness, device checks, policy settings, integration settings.

### Calendar

- [ ] Calendar landing: scheduling value, availability and booking story, CTA.
- [ ] Calendar home: day/week/month views, resource calendars, filters, quick create.
- [ ] Event detail: agenda, attendees, status, linked Meet/Projects records, reminders, notes.
- [ ] Booking/availability setup: working hours, buffers, booking types, conflict rules.
- [ ] Reminder/ops queue: pending reminders, stale events, response posture, automation controls.

## Analytics and Reporting

### Analytics

- [ ] Analytics landing: dashboard/BI value, semantic metrics story, CTA.
- [ ] Dashboard index: dashboards list, ownership, filters, favorites, create action.
- [ ] Dashboard editor: widgets, layout, metric picker, filters, preview, save/share.
- [ ] Ask-your-data screen: prompt input, answer cards, suggested metrics, follow-up prompts.
- [ ] Public/share/embed screen: shared dashboard preview, embed code, access controls.

### Reports

- [ ] Reports landing: scheduled reporting value, export/share story, CTA.
- [ ] Report definition list: templates, schedules, statuses, owners, quick actions.
- [ ] Report builder/detail: parameters, output formats, recipients, delivery rules, approvals.
- [ ] Run history: run timeline, delivery state, export/download, errors, retry.
- [ ] Share and approvals ops: recipient verification, approval queue, escalation controls, public-share policy.

### Advertiser

- [ ] Advertiser landing: ad operations and campaign-performance story, CTA.
- [ ] Campaign dashboard: active campaigns, budgets, channel mix, status filters.
- [ ] Campaign detail: creative sets, targeting, spend state, approvals, notes.
- [ ] Creative and audience screen: assets, audience segments, channel mapping, publish state.
- [ ] Advertiser ops screen: underperforming campaigns, billing settlement posture, export and pacing alerts.

## Finance Core

### Books

- [ ] Books landing: accounting core value, statements and traceability overview, CTA.
- [ ] Ledger home: accounts list, balances, recent journals, filters.
- [ ] Journal entry screen: debit/credit lines, validation, posting state, references.
- [ ] Financial statements: trial balance, P&L, balance sheet, cash or ledger summaries.
- [ ] Close and controls screen: close periods, posting locks, reconciliation posture, ops queue.

### GST

- [ ] GST landing: filing/compliance value, India-specific workflow summary, CTA.
- [ ] GST dashboard: liability snapshot, filing calendar, reconciliation posture, warnings.
- [ ] Invoice and tax data view: transaction list, mismatches, tax buckets, filters.
- [ ] Return preparation screen: return type, draft data, adjustments, review gates.
- [ ] Filing/reconciliation ops: filing readiness, exception queue, export package, portal adapter state.

### Invoicing

- [ ] Invoicing landing: invoice-to-collection value, CTA.
- [ ] Invoice list: statuses, ageing, customer filters, payment state, actions.
- [ ] Invoice editor: customer, lines, tax, due dates, payment link options, preview/send.
- [ ] Invoice detail: timeline, payments, reminders, credit notes, export/share.
- [ ] Collections screen: reminder cadence, overdue queue, sweep actions, receivables posture.

### Payroll

- [ ] Payroll landing: payroll and statutory value, CTA.
- [ ] Payroll runs list: cycle status, headcount, payable totals, locks.
- [ ] Payroll run detail: employees, earnings/deductions, errors, approvals, export.
- [ ] Payslip and disbursement screen: payout method, references, remittance state, payslip outputs.
- [ ] Statutory summary screen: statutory totals, due items, remittance posture, audit/export.

### Spend

- [ ] Spend landing: card and reimbursement control story, CTA.
- [ ] Spend queue: requests, policy state, card/reimbursement split, review filters.
- [ ] Expense detail: receipt, extraction metadata, policy notes, accounting mapping.
- [ ] Policy and controls screen: card controls, policy thresholds, approvers, automation.
- [ ] Spend ops/analytics: violations, pending reviews, export, finance summaries.

### Budget

- [ ] Budget landing: planning and variance value, CTA.
- [ ] Budget list: periods, owners, lock state, totals, status.
- [ ] Budget detail: allocations, forecast vs actual, variance, approvals, notes.
- [ ] Revision/version screen: snapshots, compare versions, revise assumptions, restore.
- [ ] Budget control screen: over-budget queue, alerts, export, accounting summary.

### Bank Reconciliation

- [ ] Bank Recon landing: statement import and matching value, CTA.
- [ ] Statement list: imported statements, period, account, status.
- [ ] Reconciliation workspace: bank lines, matched entries, unmatched exceptions, filters.
- [ ] Exception detail: category, confidence, due date, notes, review actions.
- [ ] Review ops screen: exception queue, auto-match performance, export, close posture.

## Operations

### Inventory

- [ ] Inventory landing: stock, warehouse, and reorder story, CTA.
- [ ] Inventory catalog: items, variants, warehouse totals, filters, barcode lookup.
- [ ] Item detail: stock ledger, reorder targets, forecast, transfers, attachments.
- [ ] Warehouse operations: transfer, picking, packing, cycle count, adjustments.
- [ ] Replenishment/ops screen: low stock queue, forecast-driven reorder list, execution drilldown.

### Purchase

- [ ] Purchase landing: procurement and AP story, CTA.
- [ ] PO list: statuses, vendors, due dates, approval state, filters.
- [ ] PO detail/editor: lines, vendor terms, receipts, approvals, notes.
- [ ] Bills and matching screen: GRN, 3-way match, discrepancies, payment state.
- [ ] Vendor payment/ops screen: AP ageing, due payouts, approval queue, export.

### Manufacturing

- [ ] Manufacturing landing: BOM and work-order story, CTA.
- [ ] BOM and routing list: products, BOM versions, routing steps, readiness.
- [ ] Work orders board: release state, stage progress, blockers, capacity signals.
- [ ] Work order detail: materials, operations, quality gates, output capture.
- [ ] Production ops screen: backlog, stage queue, costing posture, maintenance or exception items.

### Quality

- [ ] Quality landing: inspections and CAPA story, CTA.
- [ ] Inspection plans list: templates, triggers, statuses, assigned teams.
- [ ] Inspection execution screen: checklist items, pass/fail capture, evidence, disposition.
- [ ] Non-conformance detail: severity, owner, corrective action, closure state.
- [ ] CAPA/quality ops screen: open NCs, overdue actions, trend summary, export.

## HR and People

### HR Core

- [ ] HR landing: employee master and lifecycle value, CTA.
- [ ] Employee directory: people list, org filters, status, quick actions.
- [ ] Employee profile: personal/job data, documents, lifecycle events, manager chain.
- [ ] Org/admin screen: departments, designations, roster, sync posture.
- [ ] HR reports/readiness screen: missing data, lifecycle queue, export, compliance posture.

### Recruit

- [ ] Recruit landing: hiring pipeline value, CTA.
- [ ] Jobs and pipeline list: open roles, candidate counts, stage summary, sourcing channels.
- [ ] Candidate detail: resume, parsed data, scorecards, interview timeline, feedback.
- [ ] Interview and offer screen: schedules, panel feedback, offer generation, approvals.
- [ ] Hiring ops/reporting: bottlenecks, pending feedback, sourcing sync, export.

### Attendance

- [ ] Attendance landing: capture modes and compliance value, CTA.
- [ ] Attendance dashboard: today status, late/missed punches, shift coverage, filters.
- [ ] Attendance records screen: clock events, source, location/geofence, regularization state.
- [ ] Shift and policy screen: shifts, geofence setup, QR/device settings, rules.
- [ ] Corrections/ops screen: regularization queue, anomalies, export, payroll sync posture.

### Leave

- [ ] Leave landing: leave policy and balances story, CTA.
- [ ] Leave dashboard: balances, pending requests, holiday view, team calendar.
- [ ] Request detail: dates, policy impact, overlaps, approval history, notes.
- [ ] Policy and holiday screen: leave types, accruals, holiday calendars, rules.
- [ ] Leave ops/reporting: pending approvals, conflict queue, payroll sync, exports.

### Appraisals

- [ ] Appraisals landing: performance cycle story, CTA.
- [ ] Review cycle list: cycles, states, calibration posture, due dates.
- [ ] Review form/detail: goals, rubric, feedback, ratings, development notes.
- [ ] Calibration screen: manager comparisons, outliers, compensation linkage.
- [ ] Cycle analytics/export: completion, score distribution, compensation sync posture.

### Learning

- [ ] Learning landing: LMS value, CTA.
- [ ] Course catalog: courses, progress, assignments, categories, create action.
- [ ] Course detail: lessons, quizzes, assignments, completion rules, certificate posture.
- [ ] Learner execution screen: lesson player, quiz attempt, assignment upload, progress.
- [ ] Learning ops/reporting: overdue learners, completions, certificates, exports.

## Support

### Desk

- [ ] Desk landing: omnichannel support story, CTA.
- [ ] Ticket queue: inboxes, SLA state, ownership, priorities, filters.
- [ ] Ticket detail: timeline, customer context, replies, linked channels, macros.
- [ ] Follow-up and assignment ops: assignment queue, follow-up queue, automation sweep, history.
- [ ] Desk policy/settings: routing rules, assignment pools, SLA policy, automation defaults, audit/history.

### Knowledge Base

- [ ] KB landing: public/internal knowledge value, CTA.
- [ ] Article list: drafts, published articles, categories, search, featured articles.
- [ ] Article editor: body, SEO, taxonomy, comments, version history, restore.
- [ ] Public help center: themed index, article pages, feedback, escalation CTA.
- [ ] Editorial insights/ops: stale articles, feedback trends, KB-to-Desk linkage.

### Live Chat

- [ ] Live Chat landing: embedded site chat story, CTA.
- [ ] Inbox list: conversations, queue state, visitor context, routing badges.
- [ ] Conversation detail: transcript, bot assist, reply composer, Desk linkage.
- [ ] Widget/inbox settings: branding, automation mode, hours, routing rules.
- [ ] Chat ops screen: unresolved queue, escalation state, transcript export, reopen/resolve controls.

### Field Service

- [ ] Field Service landing: dispatch and mobile execution value, CTA.
- [ ] Work order board: assignment state, schedules, territory or route filters.
- [ ] Dispatch screen: technician calendar, route planning, customer updates, conflicts.
- [ ] Work order detail: tasks, parts, proof, notes, signatures, closure state.
- [ ] Field ops screen: unassigned work, overdue visits, parts usage, mobile completion posture.

### Survey

- [ ] Survey landing: reusable survey and analytics story, CTA.
- [ ] Survey list: templates, live surveys, status, response totals.
- [ ] Survey builder: questions, logic, templates, targeting, embeds.
- [ ] Response view: answer feed, segmentation, response details, export.
- [ ] Survey ops/analytics: low-response alerts, follow-up recommendations, trend summaries.

## Marketing

### Campaigns

- [ ] Campaigns landing: audience and sequence story, CTA.
- [ ] Campaign list: status, audience, sequence stage, delivery totals, filters.
- [ ] Campaign editor: audience, content, schedule, compliance settings, preview.
- [ ] Audience/list screen: segments, imports, exclusions, growth metrics.
- [ ] Performance/ops screen: opens/clicks/conversions, deliverability, paused failures, resend actions.

### SMS & WhatsApp

- [ ] SMS/WhatsApp landing: India messaging/compliance story, CTA.
- [ ] Template list: approved templates, DLT state, category, usage.
- [ ] Campaign/send screen: audience, template, timing window, compliance warnings.
- [ ] Delivery detail: message status, gateway response, conversation handoff, costs.
- [ ] Messaging ops screen: delivery failures, template issues, compliance queue, analytics.

### Social Media

- [ ] Social landing: scheduling and engagement story, CTA.
- [ ] Content calendar: scheduled posts, channels, gaps, quick create.
- [ ] Post composer: copy, media, approvals, schedule, previews by network.
- [ ] Engagement inbox: comments/messages, assigned responses, status, linked desk actions.
- [ ] Social analytics: reach, engagement, content performance, campaign grouping.

### Events

- [ ] Events landing: event operations and registrations story, CTA.
- [ ] Event list: statuses, registrations, dates, venues, filters.
- [ ] Event setup/detail: agenda, speakers, registration form, reminders, ticketing state.
- [ ] Registration/attendee screen: attendee records, check-in, communication state, export.
- [ ] Event ops screen: readiness queue, reminder status, post-event analytics, follow-up.

## Website and Commerce

### Website Builder

- [ ] Website Builder landing: visual site builder story, CTA.
- [ ] Site/page index: sites, pages, draft/live state, themes, publish state.
- [ ] Page builder: sections, block library, layout controls, SEO panel, preview.
- [ ] Theme/settings screen: fonts, colors, nav/footer, domain, forms.
- [ ] Publish/release screen: readiness, deployment history, rollback, build status.

### Sites

- [ ] Sites landing: hosted sites and release-management story, CTA.
- [ ] Site list: sites, domains, release status, environments, owners.
- [ ] Site detail: pages, sections, navigation, SEO, release notes, preview.
- [ ] Publish pipeline screen: readiness, build linkage, releases, rollback, domain status.
- [ ] Site ops screen: broken pages, stale drafts, build failures, performance and runtime posture.

### Store

- [ ] Store landing: catalog-to-fulfillment story, CTA.
- [ ] Catalog screen: products, categories, pricing, stock state, publish status.
- [ ] Product detail/editor: media, variants, inventory, SEO, reviews.
- [ ] Orders screen: order queue, payment state, shipping, returns, customer details.
- [ ] Commerce ops screen: fulfillment backlog, abandoned carts, returns, sales analytics.

### Booking

- [ ] Booking landing: appointment booking and payment story, CTA.
- [ ] Service/slot catalog: services, staff, availability, filters, booking CTA.
- [ ] Booking flow: slot picker, customer details, payment, confirmation.
- [ ] Booking detail: appointment state, reminders, notes, reschedule/cancel actions.
- [ ] Booking admin/ops: availability rules, no-show queue, payment status, calendar sync.

## Projects and Knowledge Work

### Projects

- [ ] Projects landing: execution and planning value, CTA.
- [ ] Portfolio/project list: projects, status, owners, dates, resource pressure.
- [ ] Project detail: task views, dependencies, attachments, timeline, metrics.
- [ ] Task detail: assignee, status, due date, comments, linked records, time.
- [ ] Planning and ops screen: resource plan, automation suggestions, overdue queue, reports.

### Timesheets

- [ ] Timesheets landing: time tracking and approvals value, CTA.
- [ ] Time entry list: personal/team entries, timers, billable state, filters.
- [ ] Entry detail/editor: project, task, duration, notes, approval state.
- [ ] Approval screen: reviewer queue, lock periods, reminders, payroll/billing posture.
- [ ] Timesheet reports: summaries, billable vs non-billable, export, anomalies.

### Documents

- [ ] Documents landing: doc/wiki and collaboration story, CTA.
- [ ] Document tree/list: nested pages, filters, search, shared state, create actions.
- [ ] Document editor: body, threaded comments, versioning, collaborator roles, approvals.
- [ ] Public/share screen: branded public presentation, access mode, content, metadata.
- [ ] Document ops screen: readiness, stale/review queue, automation suggestions, activity.

## Automation and Builder

### Automate

- [ ] Automate landing: advanced orchestration story, CTA.
- [ ] Workflow list: active/paused workflows, owners, recent runs, health.
- [ ] Workflow builder: nodes, edges, conditions, mappings, validation, debug.
- [ ] Run history/detail: execution graph, logs, retries, payloads, errors.
- [ ] Governance screen: templates, approvals, permissions, environment/config state.

### Studio

- [ ] Studio landing: low-code app builder story, CTA.
- [ ] App list: generated apps, status, owners, deploy state.
- [ ] Screen builder: layout, components, bindings, actions, preview.
- [ ] Data and permissions screen: sources, queries, roles, rules, env config.
- [ ] Publish/runtime screen: preview, release notes, issues, deployment state.

### Tables

- [ ] Tables landing: Airtable-like database app story, CTA.
- [ ] Base/table list: tables, records, views, schema status, create actions.
- [ ] Table view: rows, filters, sorts, presets, quick edits, duplicate/delete.
- [ ] Record detail/form: field editor, attachments, linked records, history.
- [ ] Schema/admin screen: field types, relations, calculated fields, imports/exports, generated API posture.

## Verticals

### School

- [ ] School landing: school OS story, CTA.
- [ ] Student and class dashboard: student counts, attendance, fee posture, notices.
- [ ] Student detail: profile, classes, attendance, fees, parent links.
- [ ] Academic operations: timetable, exams, results, teacher actions, communication.
- [ ] School admin/ops: admissions, fee queue, attendance exceptions, parent portal posture.

### Clinic / Hospital

- [ ] Clinic landing: patient and appointment operations story, CTA.
- [ ] Patient and appointment dashboard: appointments, queue, doctor load, billing flags.
- [ ] Patient detail: demographics, visits, notes, prescriptions, documents.
- [ ] Visit/consultation screen: appointment state, doctor notes, orders, follow-up.
- [ ] Clinical ops screen: queues, lab/pharmacy/billing readiness, exceptions.

### Hotel

- [ ] Hotel landing: reservation and front-desk story, CTA.
- [ ] Reservation board: arrivals, departures, room state, occupancy, filters.
- [ ] Reservation detail: guest info, room assignment, charges, check-in/out state.
- [ ] Front desk/housekeeping screen: room status, cleaning queue, incidents, service requests.
- [ ] Revenue and ops screen: OTA sync posture, billing, no-shows, occupancy analytics.

### Restaurant

- [ ] Restaurant landing: POS and table operations story, CTA.
- [ ] Table and service dashboard: table map, statuses, open orders, rush indicators.
- [ ] Order screen: menu, modifiers, line items, KOT state, payment posture.
- [ ] Kitchen/service screen: KOT queue, served state, delays, station routing.
- [ ] Restaurant ops screen: billing summary, cancelled/void items, delivery and loyalty posture.

### Real Estate

- [ ] Real Estate landing: listing and lead workflow story, CTA.
- [ ] Listings and lead dashboard: active listings, lead pipeline, site visits, status.
- [ ] Listing detail: media, specs, availability, documents, publish state.
- [ ] Lead and visit screen: lead profile, source, interactions, scheduled visits, follow-up.
- [ ] Real-estate ops screen: broker tasks, offer/negotiation posture, commission and docs queue.

### CA Firm

- [ ] CA Firm landing: compliance operations story, CTA.
- [ ] Client dashboard: clients, due filings, risk flags, statuses.
- [ ] Client detail: profile, compliance tasks, deadlines, documents, notes.
- [ ] Filing task screen: task details, readiness, assignee, submission state.
- [ ] Firm ops screen: overdue work, recurring compliance schedule, billing and portal posture.

### Salon

- [ ] Salon landing: appointments, memberships, and stylist ops story, CTA.
- [ ] Booking dashboard: today's bookings, staff load, no-shows, status.
- [ ] Client detail: profile, service history, packages, preferences, notes.
- [ ] Appointment/service screen: booked service, staff assignment, bill state, product use.
- [ ] Salon ops screen: stylist planning, package utilization, product usage, loyalty posture.

### Construction

- [ ] Construction landing: project and site execution story, CTA.
- [ ] Project dashboard: active sites, milestone posture, BOQ progress, blockers.
- [ ] Project/site detail: BOQ lines, updates, assignees, attachments, statuses.
- [ ] Site update screen: progress notes, materials, quality issues, photos/documents.
- [ ] Construction ops screen: subcontractor queue, milestone billing posture, material and quality exceptions.

### Gym

- [ ] Gym landing: memberships and member operations story, CTA.
- [ ] Member dashboard: active members, renewals due, check-ins, trainer load.
- [ ] Member detail: plan, attendance, billing, goals, trainer notes.
- [ ] Check-in and plan screen: visit capture, membership actions, payment state.
- [ ] Gym ops screen: renewals, billing exceptions, trainer schedules, member engagement posture.

## Admin and Tenant Control

### Admin Console

- [ ] Admin Console landing: super-admin control plane story, CTA.
- [ ] Tenant list: tenant status, plans, health, usage, search/filter.
- [ ] Tenant detail: plan, health, flags, usage, billing, impersonation actions.
- [ ] Platform health screen: jobs, queues, incidents, release or environment posture.
- [ ] Governance/reporting screen: audits, exports, risky tenants, operational controls.

### Settings

- [ ] Settings landing: tenant configuration center story, CTA.
- [ ] Company profile screen: company data, branding, contact, tax basics.
- [ ] Roles and permissions: roles, members, grants, invites, security notes.
- [ ] Integrations/API/webhooks screen: connectors, tokens, keys, webhook events, status.
- [ ] Audit/config screen: audit logs, config history, environment posture.

### Mobile

- [ ] Mobile landing: mobile command-center story, CTA.
- [ ] Device list: devices, versions, last seen, push state, platform filters.
- [ ] Device detail: sessions, permissions, notifications, sync posture.
- [ ] Mobile critical actions screen: app shortcuts to key workflows, offline indicators.
- [ ] Mobile ops screen: device health, push delivery posture, rollout/update status.

## Social and Security

### Space

- [ ] Space landing: community/social network story, CTA.
- [ ] Feed/home: posts, reactions, comments, spaces, announcements.
- [ ] Space detail: members, pinned content, moderation, events, monetization hooks.
- [ ] Post detail/composer: rich media, comments, reactions, moderation actions.
- [ ] Moderation/analytics screen: reports, policy actions, engagement summary.

### Pulse

- [ ] Pulse landing: engagement and survey story, CTA.
- [ ] Pulse campaign list: surveys, send schedules, anonymity settings, response totals.
- [ ] Pulse builder/detail: questions, audiences, cadence, schedule, preview.
- [ ] Response insights screen: eNPS/trends, themes, segmentation, action prompts.
- [ ] Pulse ops screen: low response, follow-up actions, trend warnings, exports.

### Vault

- [ ] Vault landing: zero-knowledge credential story, CTA.
- [ ] Vault list: items, folders, health states, sharing flags.
- [ ] Vault item detail: fields, attachments, TOTP, sharing, audit visibility.
- [ ] Security health screen: weak/reused passwords, missing MFA, exposure posture.
- [ ] Vault policy/audit screen: access logs, sharing rules, rotation actions.

### Directory

- [ ] Directory landing: identity and SSO story, CTA.
- [ ] User directory: users, groups, statuses, search, quick actions.
- [ ] Identity detail: sessions, MFA state, apps, policies, lifecycle events.
- [ ] SSO and provisioning screen: OIDC/SAML, SCIM, app config, sync posture.
- [ ] Policy ops screen: risky sessions, lifecycle queue, access reviews, exports.

### Assist

- [ ] Assist landing: remote support and session story, CTA.
- [ ] Session queue: active/pending sessions, owners, customer/device context.
- [ ] Session detail: controls, recording state, transfer, chat, audit notes.
- [ ] Device/asset screen: supported devices, unattended hosts, software posture.
- [ ] Assist ops screen: recording retention, unresolved sessions, SLA or quality follow-up.

### ATMA

- [ ] ATMA landing: AI memory, retrieval, and grounded assistant story, CTA.
- [ ] Knowledge and memory screen: memories, sources, freshness, confidence, curation actions.
- [ ] Prompt and response workspace: prompt input, grounded answer, cited context, follow-up actions.
- [ ] Retrieval/debug screen: source hits, ranking, grounding state, rejected evidence, tuning controls.
- [ ] ATMA ops screen: stale memory queue, ingestion health, quality posture, model/runtime settings.

## Finance Extras and Marketing Extras

### Checkout

- [ ] Checkout landing: payment page builder story, CTA.
- [ ] Payment page list: pages, status, collections, expiry, filters.
- [ ] Payment page editor: branding, fields, pricing, tax/receipt rules, publish.
- [ ] Public checkout page: branded payment form, custom fields, receipts, success state.
- [ ] Checkout ops screen: reconciliation, expired links, follow-up queue, provider sync state.

### Billing

- [ ] Billing landing: subscription billing and revenue story, CTA.
- [ ] Plans screen: plan list, pricing, features, active subscribers, actions.
- [ ] Subscription screen: subscriber detail, lifecycle, invoices, dunning, usage.
- [ ] Revenue metrics screen: MRR/ARR, churn, collections, deferred vs recognized.
- [ ] Billing ops screen: dunning queue, cancellation risk, settlement and sync posture.

### Webinar

- [ ] Webinar landing: webinar funnel and live session story, CTA.
- [ ] Webinar list: upcoming/live/on-demand webinars, registration totals, statuses.
- [ ] Webinar setup/detail: registration form, presenters, agenda, reminder settings.
- [ ] Live webinar screen: host controls, attendee mode, Q&A, polls, chat.
- [ ] Webinar analytics/ops: attendance, engagement, replay stats, follow-up actions.

### Landing Page

- [ ] Landing Page product landing: AI landing-page builder story, CTA.
- [ ] Landing page list: drafts/live pages, experiments, leads, owners.
- [ ] Page builder: sections, copy, forms, experiments, preview.
- [ ] Lead capture/public page: branded public landing, forms, variants, CTA flow.
- [ ] CRO/ops screen: conversions, experiments, content issues, lead quality posture.

### Page Sense

- [ ] Page Sense landing: CRO analytics story, CTA.
- [ ] Tracking setup screen: script install, sites, status, health.
- [ ] Heatmaps and replay index: pages, sessions, filters, traffic summaries.
- [ ] Funnel/insights screen: drop-off points, experiments, recommendations, comparisons.
- [ ] Optimization ops screen: issue queue, winning variants, analyst notes, export.

## Collaboration Extras

### Writer

- [ ] Writer landing: collaborative word processor story, CTA.
- [ ] Document list: drafts, shared docs, templates, recents, filters.
- [ ] Editor screen: page canvas, comments, review, export, share controls.
- [ ] Review screen: tracked changes, reviewer notes, approvals, compare versions.
- [ ] Writer ops/template screen: templates, exports, collaboration posture, publishing/share state.

### Sheet

- [ ] Sheet landing: collaborative spreadsheet story, CTA.
- [ ] Workbook list: files, recents, shared status, templates.
- [ ] Workbook screen: grid, formulas, charts, filters, comments, data connections.
- [ ] Analysis screen: pivots, charts, summaries, imports, linked data.
- [ ] Collaboration/export screen: permissions, comments, versions, exports, publishing.

### Show

- [ ] Show landing: presentation builder story, CTA.
- [ ] Deck list: decks, templates, statuses, shares, recents.
- [ ] Slide editor: slide canvas, block tools, theme, notes, media, AI assist.
- [ ] Present/review screen: presenter mode, comments, review states, exports.
- [ ] Template/publish screen: templates, branding, share/publish, version state.

### Sign

- [ ] Sign landing: e-sign workflow story, CTA.
- [ ] Request list: pending/completed/declined requests, filters, owners.
- [ ] Template/document prep: upload, fields, signer roles, sequence, reminders.
- [ ] Signer experience: branded signing screen, validation, consent, completion.
- [ ] Audit/compliance screen: audit trail, reminders, provider state, exports.

### Notebook

- [ ] Notebook landing: note capture story, CTA.
- [ ] Note list: cards, tags, notebooks, reminders, recents.
- [ ] Note detail/editor: rich note types, attachments, links, summary, reminder.
- [ ] Search and organization screen: saved searches, filters, notebooks, pinning.
- [ ] Notebook review screen: reminders due, recent edits, export/share posture.

### Todo

- [ ] Todo landing: task capture and personal workflow story, CTA.
- [ ] Task list: today, upcoming, recurring, shared lists, priorities.
- [ ] Task detail: notes, due date, recurrence, linked records, reminders.
- [ ] Planning screen: my day, calendar sync, grouping, quick capture.
- [ ] Todo review screen: overdue tasks, completion trends, reminders, exports.

### Voice

- [ ] Voice landing: work voice platform story, CTA.
- [ ] Voice project list: scripts, renders, presets, statuses.
- [ ] Dictation/generation workspace: input, transcript or script, model/preset controls, preview.
- [ ] Render detail: audio versions, metadata, export, share state.
- [ ] Voice ops screen: queue, failures, provider state, asset history, runtime posture.

### Music

- [ ] Music landing: prompt-to-track generation story, CTA.
- [ ] Track/project list: concepts, renders, status, moods, genres.
- [ ] Music generation workspace: prompt, genre, mood, lyrics ideas, arrangement controls.
- [ ] Track detail: versions, playback, metadata, export/share actions.
- [ ] Music ops screen: render queue, failures, model state, asset history.

## Developer Platform, Legal, and Unique Apps

### Build

- [ ] Build landing: AI app generation platform story, CTA.
- [ ] Prompt intake screen: app idea, mode, outputs, constraints, starter pack choice.
- [ ] Planner/generation screen: plan steps, generated artifacts, preview status, logs.
- [ ] Preview/test screen: running preview, checks, issues, suggested fixes.
- [ ] Deploy/publish screen: targets, credentials, releases, marketplace submission posture.

### MCP Server

- [ ] MCP Server landing: StepUp-as-tools story, CTA.
- [ ] Tool registry screen: available tools, categories, tenant scope, enabled state.
- [ ] Auth and permissions screen: tenant auth, scopes, keys, rate limits.
- [ ] Tool invocation logs: recent calls, outcomes, latency, actor, payload summary.
- [ ] MCP admin screen: audits, environment health, policy state, docs/examples.

### Flow

- [ ] Flow landing: simple integrations story, CTA.
- [ ] Flow list: active flows, triggers, owners, health, templates.
- [ ] Trigger-action builder: trigger, action chain, mappings, test run, validation.
- [ ] Execution log screen: runs, failures, payloads, retries, webhook events.
- [ ] Connector/template screen: connector setup, template gallery, runtime config.

### Contracts

- [ ] Contracts landing: contract lifecycle story, CTA.
- [ ] Contract list: drafts, reviews, signatures, expiries, statuses.
- [ ] Contract editor/detail: clauses, parties, approvals, comments, versioning.
- [ ] Approval/signature screen: approvers, signer queue, reminders, provider state.
- [ ] Contract ops screen: renewals, risky clauses, obligations, exports/audit.

### Pocket

- [ ] Pocket landing: founder daily business score story, CTA.
- [ ] Pocket home: single-screen score, alerts, daily digest, action cards.
- [ ] Detail drilldown: revenue, support, ops, HR, custom risk cards.
- [ ] Brief/history screen: daily briefs, prior actions, trends, follow-up status.
- [ ] Pocket settings screen: role views, notification channel, thresholds, summary rules.

### Connect

- [ ] Connect landing: ONDC integration story, CTA.
- [ ] Catalog sync screen: products, sync state, errors, publish controls.
- [ ] Order queue: ONDC orders, statuses, fulfillment state, customer details.
- [ ] Fulfillment detail: shipments, invoices, returns, exceptions, channel notes.
- [ ] Connect ops screen: channel health, reconciliation, sync failures, analytics.

### Lens

- [ ] Lens landing: AR assistance story, CTA.
- [ ] Session list: active/recent AR sessions, owners, device context.
- [ ] Live AR session: camera view, annotations, object hints, recording controls.
- [ ] Session review screen: replay, captured media, notes, linked support records.
- [ ] Lens ops screen: device compatibility, recording storage, model/runtime posture.

### Browser

- [ ] Browser landing: secure workspace browser story, CTA.
- [ ] Browser workspace home: profiles, workspaces, quick links, AI sidebar prompt.
- [ ] Policy screen: profile rules, site controls, isolation settings, extensions.
- [ ] Session and activity view: active profiles, tabs/sessions, risk or audit events.
- [ ] Browser admin screen: policy rollouts, incidents, device posture, usage analytics.
