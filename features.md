# StepUp — Complete Feature List

> **StepUp** is a greenfield Business OS monorepo delivering 78+ integrated apps across 20 categories, plus an AI-powered app generation platform (`StepUp Build`). It is built as a modular monolith with shared platform services, unified auth/tenancy, and deep cross-app workflows.

---

## 1. PLATFORM FOUNDATION

### 1.1 Architecture & Runtime
- **Modular monolith** — strict module template per app: `router`, `service`, `schema`, `jobs`, `repository`, `events`, `swagger`
- **Tenant-scoped everything** — all queries, mutations, jobs, and events are isolated by tenant
- **Cursor pagination** with default page size of 20 across all list surfaces
- **Zod validation** on all API inputs
- **Audit log** on every mutation
- **Socket.IO realtime events** on all mutations (`module.record.created`, `.updated`, `.deleted`)
- **BullMQ background jobs** for exports, deliveries, reminders, report runs, payroll, reconciliation sweeps
- **MinIO** for file uploads and asset storage
- **Meilisearch + pgvector** for keyword and semantic search
- **Ollama-first AI orchestration** with Claude fallback (ATMA)
- **LiveKit** for meetings and webinars
- **i18n** support for `en` and `hi`
- **Swagger/OpenAPI** auto-generation for all routes

### 1.2 Shared Business Core
Reusable entities across every app:
- Contacts, Companies, Customers, Vendors
- Products, Warehouses, Accounts, Taxes
- Invoices, Payments, Tasks, Comments
- Activities, Tags, Attachments, Templates, Approvals

### 1.3 Shared Platform Modules
| Module | Capabilities |
|--------|-------------|
| **Identity/Auth** | JWT sessions, password reset, SSO, MFA, SCIM, role-based access, session revocation |
| **Tenancy** | Multi-tenant workspaces, tenant switcher, impersonation, plan controls |
| **RBAC/Permissions** | Granular roles (Admin, Manager, Operator, Viewer), permission grants, invites |
| **Audit Log** | Immutable mutation history, who-changed-what, exportable audit trails |
| **Notifications** | Email, SMS, WhatsApp, in-app, push notifications, scheduled delivery, bulk messaging |
| **Search/Indexing** | Tenant-scoped keyword search, semantic retrieval, vector search, cross-app ranking |
| **AI Orchestration (ATMA)** | Smart compose, OCR/extraction, summarization, classification, forecasting, semantic search, voice commands |
| **Workflow Runtime** | Visual workflow builder, triggers, actions, conditions, execution history, retries, governance |
| **Integration Credentials** | Secure credential vault, OAuth adapters, webhook verification, sandbox-first verification |
| **Export/PDF Service** | PDF generation, CSV/Excel/JSON exports, report artifact storage, tokenized public sharing |
| **Realtime Gateway** | Socket.IO events, live chat transport, meeting signaling, cross-app sync |
| **File Storage** | MinIO-backed uploads, signed access URLs, attachment metadata, DICOM support |
| **App Registry/Navigation** | 78-app catalog, manifest-driven sidebar, app launcher, cross-app deep links |

### 1.4 Cross-App Workflows
- Mail thread → Desk ticket escalation (with origin preservation)
- Email → CRM lead capture
- Calendar event → Meet room auto-link
- Booking → Payment → Calendar sync
- Desk → Knowledge Base article suggestions
- Inventory → Purchase → Store catalog sync
- Payroll → Books journal posting
- Analytics/Reports over shared data
- Website/Store/Live Chat → Lead capture pipeline
- GST Invoicing → Books posting → GST return prep

---

## 2. COMMUNICATION SUITE (4 Apps)

### 2.1 StepUp Mail — AI-First Business Mail
- IMAP/SMTP account connectivity, unified inbox
- Folder and thread browsing with pagination
- Thread-based reply, reply-all, forward
- AI smart reply and thread reply assistance
- Composer with recipients, subject, templates, signature, schedule/send, attachments
- Snooze, unread/snooze state, rule automation badges
- Template CRUD, template-to-compose application
- Draft scheduling, snooze handling, delivery-state tracking (draft/queued/sent/failed)
- Thread mark-read actions, TXT/JSON export
- Mailbox reporting, signatures/settings
- Mail thread → Desk ticket escalation with origin metadata preserved

### 2.2 StepUp Chat — Encrypted Business Messaging
- Direct messages, groups, channels
- Room model with membership, roles, mute/archive
- Real-time message stream with pagination
- Message reactions, read-state visibility
- Media pipeline, attachment support
- Room settings, analytics, reports
- Room duplicate/delete/leave lifecycle
- JSON/TXT export
- Business inbox for customer conversations
- E2E key exchange (planned)

### 2.3 StepUp Meet — Browser-Native HD Meetings
- Meeting rooms with calendar-linked sessions
- LiveKit integration for video tiles, screen share
- Meeting scheduler: topic, participants, agenda, permissions
- Session controls: mute, leave, hand raise, device settings
- Recording, transcription, session summary
- Action items, attendance tracking, follow-up links
- Room readiness, device checks, policy settings

### 2.4 StepUp Calendar — Shared Scheduling
- Day/week/month views, resource calendars
- Drag-drop rescheduling, recurrence expansion (RRULE)
- Event CRUD, attendee tracking, availability
- Booking types, conflict rules, buffer settings
- Reminder queue, reminder sweep automation
- Shared resource booking, range reporting
- JSON/ICS export, calendar sync
- Meet links auto-generation

---

## 3. ANALYTICS & INTELLIGENCE (2 Apps)

### 3.1 StepUp Analytics — Self-Service BI
- Dashboard schema with widgets and layouts
- Widget rendering with native data adapters
- Query builder, saved queries
- Ask-your-data: natural language to insights
- AI insights and forecasting
- Dashboard editing, preview, save/share
- Public dashboard share/read views, embeddable analytics

### 3.2 StepUp Reports — Scheduled Reports Engine
- Report templates, parameter-driven reports
- Export jobs (PDF, Excel, CSV) with queued execution
- Delivery queue with scheduling (daily, weekly, monthly)
- Recurring schedules with duplicate-safe due-run queueing
- Delivery history per recipient, retry failed deliveries
- Secure tokenized public sharing with expiry and access codes
- Recipient-scoped delivery links, revocable per recipient
- Approval workflow for public share/delivery governance
- Escalation recipients, domain allowlists
- History export, rerun from prior runs, history-to-policy promotion

---

## 4. FINANCE CORE (7 Apps)

### 4.1 StepUp Books — Accounting Core
- Chart of accounts, journal engine, double-entry bookkeeping
- Debit/credit validation, balanced journal posting
- Financial statements: Trial Balance, P&L, Balance Sheet, Cash/Ledger summaries
- Close periods, posting locks after close
- Reconciliation snapshots, finance control tower
- Invoice → Books auto-posting (receivables, revenue, GST)
- Payroll → Books accrual + payout posting
- Purchase bill → Books payables posting with transactional reversal
- Bank reconciliation settlement postings

### 4.2 StepUp GST — India GST Compliance
- GST masters, return generation (GSTR-3B preview)
- Draft return creation from live invoice/purchase data
- E-invoice and e-way bill compliance draft previews
- Portal adapters (planned), reconciliation, filing automation
- Liability reports, tax bucket analysis

### 4.3 StepUp Invoicing — Invoice Lifecycle
- GST-ready invoice creation with per-line HSN/SAC
- Multi-line drafting, tax calculation
- On-demand PDF generation
- Payment links (Razorpay), tokenized public payment pages
- Public callback verification, webhook settlement ingestion
- Reminder delivery via BullMQ/SMTP
- Credit note issuance with Books posting
- Collections drilldown, overdue queue, receivables posture
- Books sync on creation and payment

### 4.4 StepUp Payroll — Indian Payroll
- Salary structures, statutory calculations (PF, ESI, PT, TDS)
- Multi-employee payroll runs, payslip generation
- CSV export, Form outputs
- Statutory liability/remittance drilldown
- Payroll accrual + payout posting into Books
- Payout/disbursement controls with verified method, reference, paid timestamp

### 4.5 StepUp Spend — Corporate Spend Management
- Card controls, expense workflow, reimbursement tracking
- Receipt attachment, OCR extraction metadata
- Policy evaluation (threshold/category-based)
- Approval workflow, Books posting on approval
- Budget allocation linkage (committed vs actual spend)
- Automation sweep: policy posture refresh, auto-flag review-required

### 4.6 StepUp Budget — Budget Planning
- Budget periods, allocation lines, owner tracking
- Forecast vs actual, variance analysis
- Approval/lock/archive workflow controls
- Linked spend visibility from live Spend requests
- Finance alert sweeps for at-risk lines
- Inline forecast revision, stored version snapshots
- Version preview, export

### 4.7 StepUp Bank Reconciliation
- Bank statement import (multi-format), parser breadth
- Auto-matching rules, manual matching
- Exception queue with confidence scores
- Exception categorization, review/ignored states
- Books-linked settlement for invoice and purchase matches
- Low-confidence/variance review scheduling
- Exception drilldown/sweep controls

---

## 5. OPERATIONS (4 Apps)

### 5.1 StepUp Inventory — Warehouse & Stock
- Product model with variants, SKUs
- Stock ledger, warehouse totals, barcode lookup
- Multi-warehouse support, transfers, picking, packing
- Cycle count, stock adjustments
- Reorder alerts, forecast-aware reorder targeting
- Warehouse execution drilldown, replenishment queue
- Barcode scanning UI

### 5.2 StepUp Purchase — Procurement
- Vendor master, RFQ lifecycle
- PO lifecycle with approval controls
- GRN (Goods Receipt Note), 3-way match
- Vendor bill capture, finance review (matched/review/voided/variance-accepted)
- Verified purchase-bill posting into Books with reversal
- Vendor payment orchestration with due-date tracking
- Supplier scorecards, procurement queues

### 5.3 StepUp Manufacturing — MRP & Production
- BOM model, routing steps
- Work orders with release state, stage progress
- Capacity planning, quality-gated completion
- Stage appends, material tracking
- Linked inspection visibility
- Batch planning, shop-floor telemetry (planned)

### 5.4 StepUp Quality — Inspections & CAPA
- Inspection plans, templates, triggers
- Checklist execution: pass/fail capture, evidence upload
- Non-conformance (NC) tracking, severity, owner
- Corrective Action / Preventive Action (CAPA)
- Work-order linkage, trend summary
- Open NCs queue, overdue actions, export

---

## 6. HR & PEOPLE (6 Apps)

### 6.1 StepUp HR Core — Employee Master
- Employee records, lifecycle status controls
- Org chart, departments, designations
- Employee documents, document metadata
- Lifecycle event tracking, directory sync
- Workforce reporting, location mix visibility
- CSV export, roster management

### 6.2 StepUp Recruit — Hiring Pipeline
- Job postings, candidate pipeline
- Resume parsing, scorecards, interview scheduling
- Offer generation, offer workflows
- External sourcing sync
- Pipeline export, candidate delete, job duplicate/delete

### 6.3 StepUp Attendance — Time Capture
- Clock events: mobile, browser, QR, biometric
- Geofencing, shift management
- Regularization requests, correction actions
- Source-mix reporting, geofence posture
- Payroll sync posture, export downloads

### 6.4 StepUp Leave — Absence Management
- Leave policies, accruals, holiday calendars
- Balance tracking, request workflow, approvals
- Overlap detection, payroll sync
- Policy/holiday CRUD, report/export

### 6.5 StepUp Appraisals — Performance Reviews
- Review cycles, goal setting, rubrics
- Feedback collection, ratings, calibration
- Compensation linkage, payroll sync posture
- Cycle analytics, score distribution, completion tracking

### 6.6 StepUp Learning — Workforce LMS
- Course catalog, lessons, quizzes, assignments
- Quiz attempts, certificates
- Enrollment status tracking, completion rules
- Learning analytics, overdue learner tracking
- Course duplicate/delete, enrollment drop actions

---

## 7. SUPPORT & GROWTH (5 Apps)

### 7.1 StepUp Desk — Omnichannel Support
- Ticket model with SLA tracking, first-response capture
- Omnichannel inboxes (Mail, Live Chat, manual)
- Ticket queue with ownership, priorities, filters
- Ticket detail: timeline, customer context, replies, macros
- Routing-policy-backed assignment queue
- Assignee pools, per-assignee caps, least-loaded selection
- Automation policy defaults for assignment/follow-up sweeps
- Customer follow-up queue with recommended channel
- Cross-app customer updates: Mail thread, Live Chat conversation
- CSAT collection, closure analytics
- Desk → Field Service work order creation
- SLA breach tracking, escalation rules

### 7.2 StepUp Knowledge Base
- Public and internal articles, version history, restore
- Article editor with SEO, taxonomy, comments
- Semantic search, related articles
- Feedback collection, not-helpful escalation prompts
- Desk/Live Chat handoff integration
- Tenant-branded public help theming

### 7.3 StepUp Live Chat — Embeddable Widget
- Public widget config, embeddable site chat
- Visitor identity persistence, conversation intake
- Agent replies, transcript-driven KB suggestions
- KB-backed reply draft generation
- Desk escalation with routing recommendations
- Desk-driven customer updates back into linked conversation
- Inbox-owned widget branding, bot tone/automation policy
- Public resume tokens, automatic intake/follow-up routing

### 7.4 StepUp Field Service — Mobile Service Ops
- Work orders, dispatch queue, scheduling
- Technician assignment, status updates
- Public tracking pages, customer updates
- Parts usage, route planning (planned)
- Mobile-first execution, proof of service

### 7.5 StepUp Survey — Feedback Engine
- Reusable survey builder, question types
- Public response links, internal response capture
- Templates, embeds (planned)
- Analytics, trend summaries, support/HR integrations

---

## 8. MARKETING (4 Apps)

### 8.1 StepUp Campaigns — Email Marketing
- Audience segments, lists, imports, exclusions
- Campaign drafts, message steps, sequences
- Rollout state controls, personalization tokens
- Open/click tracking endpoints, campaign reporting
- Deliverability analytics, paused failure handling

### 8.2 StepUp SMS & WhatsApp Marketing
- DLT template registry, compliance windows
- Bulk messaging, gateway adapters
- Delivery analytics, conversation routing
- India-specific compliance (planned)

### 8.3 StepUp Social Media Manager
- Connectors: multi-channel publishing
- Content calendar, post composer
- Engagement inbox: comments/messages, response assignment
- Social analytics: reach, engagement, performance

### 8.4 StepUp Events — Event Marketing
- Event setup, registration capture
- Attendee records, seat-aware registration
- Ticket types, waitlist management
- Quick confirm/check-in/waitlist actions
- Reminder batches, calendar export
- Event analytics, post-event follow-up

---

## 9. WEBSITE & COMMERCE (4 Apps)

### 9.1 StepUp Website Builder — Visual Site Builder
- Drag-drop page builder, block library
- Section editing, theme settings (fonts, colors, nav/footer)
- SEO panel, form configuration
- Publish gating, readiness checks, deployment history
- Domain management, rollback
- Build sync, release loop

### 9.2 StepUp Store — Full eCommerce
- Product catalog, categories, variants
- Cart and checkout, orders, shipping adapters
- Returns, B2B features
- Reviews, abandoned cart recovery
- Fulfillment backlog, sales analytics

### 9.3 StepUp Booking — Appointments & Scheduling
- Service catalog, staff availability
- Slot picker, booking flow with payment
- Appointment reminders, reschedule/cancel
- Calendar sync, no-show tracking
- Availability rules, admin ops queue

### 9.4 StepUp Checkout — No-Code Payment Pages
- Branded payment page builder
- Payment link creation, collection tracking
- Hosted public `/checkout/[id]` flow
- Razorpay integration, webhook settlement
- Public callback verification, Books posting on settlement
- Partial collection, outstanding balance tracking
- Billing-aware receivable clearing

---

## 10. PROJECTS & KNOWLEDGE WORK (4 Apps)

### 10.1 StepUp Projects — Task Execution
- Boards, list, timeline, Gantt views
- Task dependencies, subtasks
- AI task breakdowns
- Attachments, linked records, time tracking
- Archive/restore, project deletion
- Calendar task scheduling, cross-project resource plan

### 10.2 StepUp Timesheets — Time Tracking
- Timer, manual entries, billable/internal split
- Weekly summary buckets, approval workflow
- Manager/team views, period locking
- Payroll/project-billing sync posture
- Export, anomaly detection

### 10.3 StepUp Documents — Collaborative Docs/Wiki
- Nested pages, block editor, version history
- Threaded comments, collaborator roles
- Share-token controls, public share pages
- Approval workflow, publishing presentation
- Activity timeline, search depth
- Document automation

### 10.4 StepUp Tables — Spreadsheet-Backed Database
- Airtable-like tables, field types, relations
- Views, filters, sorts, presets
- Calculated fields, generated REST APIs
- Public forms, CSV import/export
- Automation hooks, row-level permissions

---

## 11. AUTOMATION & BUILDER (3 Apps)

### 11.1 StepUp Automate — Advanced Workflow Orchestration
- Visual workflow builder: nodes, edges, conditions
- Trigger-action runtime with templates
- Execution history, step logs, retries
- Debug views, governance (approvals, permissions)
- n8n/Zapier-class capability

### 11.2 StepUp Studio — Low-Code App Builder
- Drag-drop screen builder, component library
- Data bindings, actions, permissions
- App creation, screen management, reordering
- Deploy flow, preview, release notes
- Generated app manifests

### 11.3 StepUp Flow — Simple Integrations
- Trigger-action automation, connector library
- Webhook triggers, HTTP actions
- Execution logs, template gallery
- Background job execution

---

## 12. VERTICAL INDUSTRY SOLUTIONS (9 Apps)

### 12.1 School Management
- Student records, classes, sections
- Fees, fee collection, fee reminders
- Attendance (student), timetable
- Exams, results, report cards
- Parent portal, parent-teacher communication
- Admissions, enrollment
- Notice board, homework assignments

### 12.2 Clinic / Hospital Management (Detailed below in Section 14)
- Patient records, EMR, appointments
- Queue management, billing
- Lab flow, pharmacy, prescriptions
- Doctor modules, vitals tracking
- Portal for patients

### 12.3 Hotel / PMS (Property Management System)
- Room inventory, room types, rates
- Reservations, check-in/check-out
- Front desk operations, housekeeping
- OTA sync (Booking.com, MakeMyTrip, etc.)
- Guest billing, invoices
- Occupancy analytics, revenue management
- Room status tracking, service requests

### 12.4 Restaurant Management
- Menu management, modifiers, categories
- Table mapping, table status
- Order intake, KOT (Kitchen Order Ticket)
- Kitchen display system (KDS)
- Billing, split bills, tips
- Delivery channel integration
- Inventory-recipe linkage
- Customer loyalty, feedback

### 12.5 Real Estate CRM
- Property listings, media, specs
- Lead capture, lead pipeline
- Site visit scheduling, visit tracking
- Broker management, commission tracking
- Offer/negotiation tracking
- Document vault for property papers
- Channel syndication (planned)

### 12.6 CA / Accounting Firm Management
- Client intake, compliance task tracking
- Filing deadlines, due-date tracking
- Filing state transitions, readiness checks
- Engagement letters, document vault
- Recurring filing automation
- Client portal for document sharing
- Billing for compliance services

### 12.7 Salon & Spa Management
- Service menu, service categories
- Appointment booking, chair/stylist roster
- Client profiles, service history
- Packages, memberships
- Product usage, inventory linkage
- Staff commissions, tips
- Loyalty programs, feedback

### 12.8 Construction Project Management
- Project setup, BOQ (Bill of Quantities)
- Site progress tracking, photo uploads
- Subcontractor workflows
- Material tracking, consumption
- Quality inspections linkage
- Billing milestones
- Site document management

### 12.9 Gym Management
- Membership plans, renewals
- Member portal, check-ins
- Attendance tracking, trainer schedules
- Billing, subscription management
- Workout plans, progress tracking
- Class scheduling, trainer assignments
- Engagement analytics

---

## 13. ADMIN, SOCIAL & SECURITY (8 Apps)

### 13.1 StepUp Admin Console
- Tenant lifecycle management, usage metering
- Plan controls, feature flags
- Health monitoring, job/queue/incident visibility
- Tenant diagnostics, impersonation
- Governance reporting, risky tenant detection

### 13.2 StepUp Settings
- Company profile, branding, tax basics
- Roles and permissions, member invites
- Integrations, API keys, webhook management
- Audit logs, config history
- Environment posture, storage visibility

### 13.3 StepUp Mobile App
- Cross-platform mobile experience
- Offline state, push notifications
- Critical module shortcuts
- Device registration, sync posture

### 13.4 StepUp Space — Social Network
- Feeds, posts, reactions, comments
- Spaces/groups, announcements
- Kudos, stories, moderation
- Community monetization hooks
- Pin/unpin, member bans, moderation queue

### 13.5 StepUp Pulse — Surveys & Engagement
- Pulse checks, eNPS, survey builder
- Anonymous mode, trend analytics
- AI theme summaries from open text
- Scheduled delivery, manager benchmarking

### 13.6 StepUp Vault — Password Manager
- AES-256-GCM encrypted vault items
- Folders, sharing, health checks
- TOTP generation, masked reveal
- Access logs, audit visibility
- Zero-knowledge architecture

### 13.7 StepUp Directory — Identity & SSO
- User directory, groups, lifecycle
- MFA, OIDC/SAML, SCIM provisioning
- Conditional access policies
- Session reviews, access audits

### 13.8 StepUp Assist — Remote Support
- Remote desktop sessions
- Attended/unattended access
- Session recording, file transfer
- Session codes, scheduling
- Branded support experience

---

## 14. FINANCE EXTRAS (2 Apps)

### 14.1 StepUp Billing — Subscription Management
- Plans, subscriptions, proration
- Trial/active/past-due lifecycle
- MRR/ARR visibility, churn tracking
- Dunning management, dunning policy
- Renewal sweeps, cancellation risk
- Checkout-linked collection pages
- Books posting for renewal receivables
- Revenue recognition (recognized vs deferred)

### 14.2 StepUp Checkout (also in Commerce)
- See Section 9.4

---

## 15. MARKETING EXTRAS (3 Apps)

### 15.1 StepUp Webinar
- Registration, attendee mode
- Host controls, Q&A, polls, chat
- LiveKit webinar mode, recording
- CRM sync, reminder dispatch
- On-demand sessions, replay stats

### 15.2 StepUp Landing Page
- AI-generated landing pages
- A/B testing, forms, dynamic text
- Conversion tracking, ROI analytics
- Publish gating, preview/published paths

### 15.3 StepUp Page Sense — CRO Analytics
- Tracking script, session recording
- Heatmaps, funnel analysis
- Drop-off insights, experiment automation
- Device/browser/country breakdowns

---

## 16. COLLABORATION EXTRAS (7 Apps)

### 16.1 StepUp Writer — Word Processor
- Real-time editing, tracked changes
- Comments, templates, exports (DOCX, PDF)
- Collaboration, review workflow
- Document-level collaborator assignment

### 16.2 StepUp Sheet — Spreadsheet
- Grid engine, formulas, charts
- Pivot tables, filters, data connections
- CSV import/export, collaboration
- Live StepUp data connections

### 16.3 StepUp Show — Presentations
- Slide editor, block tools, themes
- Templates, AI deck generation
- Presenter mode, exports (PPTX, PDF)

### 16.4 StepUp Sign — E-Signatures
- Signature requests, signer flows
- Aadhaar eSign adapters
- Audit trail, reminders
- Templates, provider adapters

### 16.5 StepUp Notebook — Notes
- Rich note cards, tags, notebooks
- Reminders, search, offline sync
- Public share links, export
- AI summarization

### 16.6 StepUp Todo — Task System
- Natural language capture (planned)
- Recurring tasks, My Day, reminders
- Shared lists, calendar sync
- Completion trends, exports

### 16.7 StepUp Voice — Voice Platform
- Real-time dictation
- Voice library and presets
- Speech generation, multilingual output
- Provider/model orchestration

### 16.8 StepUp Music — AI Music Studio
- Prompt-to-track generation
- Genre/mood/lyric controls
- Arrangement presets, track history
- Export, model/render pipeline

---

## 17. DEVELOPER PLATFORM (3 Apps)

### 17.1 StepUp Build — AI App Generation
- Plain-language app generation
- Prompt intake, planner agent
- Generation pipeline, sandbox preview
- Deploy targets, marketplace publishing
- Starter packs: Service Business OS, Member Ops, Support Portal, Internal Ops

### 17.2 StepUp MCP Server
- Tool registry exposing StepUp actions as MCP tools
- Tenant auth, scopes, rate limiting
- Tool invocation logs, audit

### 17.3 StepUp Flow
- See Section 11.3

---

## 18. LEGAL (1 App)

### 18.1 StepUp Contracts — CLM
- Contract templates, clause library
- Approval workflows, lifecycle states
- E-sign integration, AI clause analysis
- Renewals, obligation tracking, exports

---

## 19. UNIQUE DIFFERENTIATORS (5 Apps)

### 19.1 StepUp Pocket — Founder Dashboard
- Single-screen business health score
- Morning digest, alerts, action cards
- Role-based views, WhatsApp delivery
- Revenue, support, ops, HR drilldowns

### 19.2 StepUp Connect — ONDC Integration
- ONDC catalog sync, order sync
- Fulfillment, GST invoicing
- Channel analytics

### 19.3 StepUp Lens — AR Remote Assistance
- Browser-based AR sessions
- Annotation, object recognition
- Recording, Desk integration

### 19.4 StepUp Browser — Secure Workspace Browser
- Chromium-based with tenant profiles
- Workspace isolation, policy engine
- AI sidebar (ATMA), deep StepUp links

### 19.5 StepUp Music
- See Section 16.8

---

## 20. CLINIC / HOSPITAL MANAGEMENT — COMPLETE FEATURE LIST

> The following is the exhaustive feature specification for the Clinic/Hospital vertical within StepUp.

### 20.1 CORE MODULES

#### A. RECEPTION MODULE

**Patient Registration & Management**
- Quick patient search (name, phone, ID)
- Auto-generate Unique Patient ID from mobile number (e.g., `SN-9876543210`)
- Multi-location support with location-based IDs (e.g., `SN-JPN-9876543210`, `SN-DEL-9876543210`)
- New patient registration form
- Patient demographics: Name, Age, Gender, DOB, Phone, Email, Address
- Emergency contact details
- Medical history: past diseases, surgeries, allergies, family history
- Insurance details (if applicable)
- Patient profile photo upload
- Edit patient information anytime
- Patient visit history timeline
- Mark patients as VIP/Priority

**Vitals & Basic Details Entry**
- Weight (kg/lbs), Height (cm/ft), BMI (auto-calculated)
- Blood Pressure (Systolic/Diastolic), Pulse/Heart Rate
- Temperature, Oxygen Saturation (SpO2), Respiratory Rate
- Blood Sugar levels
- Custom vitals fields (configurable)
- Vital signs history graph/trends
- Abnormal vital alerts (high BP, fever, etc.)

**Fee Collection & Billing**
- Cash payment entry, UPI/Card/Online payment tracking
- Consultation fee management, test/procedure fee tracking
- Partial payment support, pending payment tracking
- Payment history per patient
- Auto-generate receipt with print option
- Daily/Monthly collection reports
- Receipt SMS/Email/WhatsApp delivery
- Discount/concession management
- GST invoice generation
- Refund management

**Report Management**
- Upload/scan previous medical reports
- Multiple formats: PDF, JPG, PNG, DICOM
- Categorize reports: MRI, CT, Blood Test, X-Ray, EEG, EMG, NCV
- Report date & source tracking
- View report history timeline
- Zoom/pan on images, report comparison (before/after)
- Share reports via WhatsApp/Email, download bundle

**Queue Management**
- Token number system
- Real-time patient status: Waiting / With Doctor / Completed
- Estimated wait time, queue display on TV screen
- Audio announcement system
- Priority queue for emergencies
- Patient check-in/check-out tracking
- Average consultation time analytics

**Appointment System**
- Book appointments (date & time slot)
- Calendar view (day/week/month)
- Appointment reminders (SMS/WhatsApp/Email)
- Reschedule, cancel appointments
- Block doctor unavailable time
- Recurring appointments
- Walk-in vs appointment differentiation
- Appointment confirmation, no-show tracking

#### B. DOCTOR MODULE

**Patient View**
- Complete patient profile, auto-populated vitals from reception
- Previous visit history, past prescriptions, previous diagnoses
- Uploaded reports gallery, medical history summary
- Allergy alerts (highlighted), last visit notes
- Patient photo for identification

**Clinical Documentation**
- Chief complaints entry, history of present illness
- Clinical examination findings, neurological examination templates
- Diagnosis entry (ICD-10 codes support), differential diagnosis
- Treatment plan, prognosis notes
- Voice-to-text dictation, clinical notes templates
- Copy from previous visit option

**Test/Report Prescription**
- Prescribe investigations: MRI Brain/Spine, CT Scan, EEG, EMG, NCV, Blood tests (CBC, Lipid, Thyroid, Vitamin B12), X-Ray, Ultrasound, ECG, Custom tests
- Special instructions per test, urgency marking (Urgent/Routine)
- Preferred lab/diagnostic center, test bundles/packages

**Medicine Prescription**
- Search from 10,000+ medicine database
- Search by brand name / generic name / salt
- Dosage patterns: 1-0-0, 0-1-0, 0-0-1, 1-1-1, 1-0-1, Custom, SOS
- Duration (days/weeks/months)
- Instructions: Before/After/With/Empty stomach
- Route: Oral/IV/IM/Topical, Medicine form: Tablet/Capsule/Syrup/Injection/Cream
- Quantity calculation (auto), special instructions per medicine
- Favorite medicines quick access, medicine templates for common conditions
- Drug interaction checker, allergy cross-check alert
- Generic substitution suggestions

**Prescription Templates (Pre-saved)**
- Migraine management, Epilepsy treatment, Parkinson's disease
- Stroke recovery, Neuropathy, Vertigo/Dizziness
- Alzheimer's/Dementia, Multiple Sclerosis
- Headache (Tension/Cluster), Back pain/Sciatica
- Custom templates (doctor can create)

**Follow-up & Advisory**
- Set follow-up date, follow-up reason/notes
- Lifestyle advice, diet recommendations, exercise suggestions
- Precautions/warnings, red flags (when to return immediately)
- Auto-reminder for follow-up

**Digital Signature**
- Doctor's digital signature, medical council registration number
- Qualification display, clinic letterhead, QR code for verification

#### C. STAFF/PRINT MODULE

**Prescription Management**
- View complete prescription with all patient details
- Diagnosis summary, medicine list with dosage, tests prescribed
- Follow-up date, edit minor details (if allowed)
- Add pharmacy notes

**Printing System**
- Professional prescription format, clinic letterhead with logo
- Multiple print templates, A4/A5 print size options
- Print preview, multiple copies option
- Print medicines separately, print tests separately
- Print patient summary, QR code for verification
- Barcode for prescription ID

**Digital Record Management**
- Archive prescription permanently, generate unique prescription ID
- Link to patient profile, add to visit history
- Mark as completed, send prescription via WhatsApp/Email
- Generate PDF, SMS prescription summary

#### D. ADMIN/MASTER DASHBOARD

**Analytics & Reports**
- Today's patient count, weekly/monthly patient trends
- Total revenue (daily/weekly/monthly/yearly)
- Cash vs online payment breakdown
- Average consultation time, most common diagnoses
- Most prescribed medicines, tests prescribed frequency
- Patient demographics (age/gender distribution)
- New vs returning patients, peak hours analysis
- Doctor performance (if multiple doctors)
- Revenue per patient, pending payments tracking
- Appointment vs walk-in ratio, patient satisfaction tracking
- Export reports (Excel/PDF)

**Multi-Location Management**
- Add multiple clinic locations
- Location-wise patient tracking, location-wise revenue
- Transfer patients between locations
- Location-specific settings, centralized database
- Location-wise staff management, compare location performance
- Unique ID per location (SN-JPN-XXX, SN-DEL-XXX)

**User Management**
- Add users (Reception/Doctor/Staff/Admin)
- Role-based access control, permission management
- User activity logs, login/logout tracking
- Password management, user performance tracking
- Multiple doctors support

**Medicine Database Management**
- Add new medicines, edit medicine details
- Medicine categories, generic name mapping
- Brand alternatives, price management
- Stock tracking (optional), expiry alerts
- Supplier management, import medicine database (CSV)

**Settings & Configuration**
- Clinic profile (name, address, contact, logo)
- Doctor profiles (qualification, registration, signature)
- Fee structure management
- Receipt template customization
- Prescription template customization
- SMS/Email/WhatsApp integration settings
- Backup & restore, data export
- Language settings, currency settings
- Tax/GST settings

### 20.2 ADVANCED FEATURES

#### Patient Portal (Optional)
- Patient login with mobile OTP
- View appointment history, download prescriptions
- View test reports, book online appointments
- Pay online, contact clinic, medication reminders

#### Communication Features
- **SMS notifications**: Appointment reminders, follow-up reminders, payment receipts, prescription ready
- **WhatsApp integration**: Send prescriptions, share reports, appointment confirmations, follow-up messages
- **Email notifications**
- **Bulk messaging**: Birthday wishes, health tips

#### Smart Features
- Intelligent search (fuzzy search), auto-suggestions
- Keyboard shortcuts, quick codes for common tasks
- Drug interaction alerts, dosage calculators (weight-based)
- Clinical decision support, treatment guidelines reference
- Medical calculator (BMI, GFR, etc.)

#### Data & Security
- Automatic daily backups, cloud backup option
- Data encryption, secure login (2FA optional)
- Audit trail (who changed what), HIPAA-compliant
- Role-based data access, session timeout, password policies

#### Inventory Management (Optional)
- Medicine stock tracking, low stock alerts
- Purchase orders, supplier management
- Expiry tracking, stock reports

#### Financial Management
- Income tracking, expense tracking
- Profit/loss reports, tax calculations
- Salary management, vendor payments
- Financial year reports

### 20.3 UI/UX FEATURES

#### Visual Effects
- Liquid morphing backgrounds, prismatic gradients
- Glass morphism cards, 3D hover effects
- Smooth animations (Framer Motion)
- Mouse-following gradient orbs, satisfying click feedback
- Loading animations, success/error toast notifications
- Smooth page transitions

#### User Experience
- Responsive design (works on all devices)
- Mobile app (iOS/Android), tablet optimization
- Dark mode, high contrast mode (accessibility)
- Print-optimized layouts, intuitive navigation
- Context-sensitive help, shortcuts guide
- Onboarding tour for new users

#### Performance
- Lightning-fast load times, offline mode
- Auto-save (never lose data), real-time sync across devices
- Optimized for low-bandwidth

### 20.4 PLATFORM SUPPORT
- Web application (any browser)
- Desktop app (Windows/Mac/Linux)
- Mobile app (Android/iOS), tablet app
- Print-friendly views
- Works offline, syncs when online

### 20.5 COMPLIANCE & STANDARDS
- HIPAA compliant (patient data security)
- GDPR ready (data privacy)
- Indian medical standards
- E-prescription compliant
- Digital signature legally valid
- Audit trails, data retention policies

### 20.6 REPORTS AVAILABLE
- Patient Reports, Revenue Reports, Attendance Reports
- Appointment Reports, Prescription Analytics
- Diagnosis Frequency, Medicine Usage Reports
- Test Prescription Reports, Payment Collection Reports
- Location-wise Comparison, Doctor Performance
- Peak Hours Analysis, Patient Demographics
- Return Patient Rate
- Custom Reports (configurable)

---

## 21. OTHER VERTICAL MANAGEMENT SYSTEMS — FEATURE SUMMARIES

### 21.1 Hotel Management System (PMS)
- **Reservations**: Online/OTA/walk-in bookings, availability calendar, rate management, overbooking controls
- **Front Desk**: Check-in/check-out, room assignment, key card integration, guest profile, VIP handling
- **Housekeeping**: Room status tracking (clean/dirty/inspected), cleaning schedules, maintenance requests
- **Billing**: Room charges, minibar, laundry, restaurant posting, folio management, split bills
- **OTA Management**: Channel manager integration, rate parity, inventory sync
- **Reporting**: Occupancy rate, ADR, RevPAR, night audit reports
- **Guest Services**: Service requests, concierge, feedback, loyalty program

### 21.2 Gym Management System
- **Memberships**: Plan creation (monthly/quarterly/yearly), renewals, upgrades/downgrades, freezes
- **Attendance**: Check-in/check-out, biometric/QR/card access, attendance reports
- **Trainers**: Trainer profiles, schedules, session booking, commission tracking
- **Classes**: Group class scheduling, booking, waitlist, instructor assignment
- **Billing**: Subscription billing, personal training payments, pro-shop sales
- **Member Portal**: Workout plans, diet charts, progress tracking, class bookings
- **Reporting**: Member retention, churn, peak hours, revenue by plan

### 21.3 School Management System
- **Students**: Admission, enrollment, student profiles, ID card generation
- **Academics**: Timetable, syllabus, lesson plans, assignments, homework
- **Exams**: Exam scheduling, mark entry, report cards, grade books, transcripts
- **Fees**: Fee structure, collection, dues tracking, receipts, scholarships
- **Attendance**: Daily attendance, leave applications, parent notifications
- **Communication**: Notice board, circulars, SMS/email to parents
- **Parent Portal**: Child progress, attendance, fees, communication with teachers
- **Transport**: Route management, vehicle tracking, student boarding
- **Library**: Book catalog, issue/return, fines

### 21.4 Restaurant Management System
- **POS**: Order taking, KOT generation, billing, split bills, tips, voids
- **Menu**: Categories, items, modifiers, combos, pricing, availability
- **Tables**: Table layout, status (occupied/vacant/reserved), reservation management
- **Kitchen**: KDS (Kitchen Display System), order routing, preparation time tracking
- **Inventory**: Recipe management, stock consumption, purchase indent
- **Staff**: Roles, shifts, attendance, tips distribution
- **Delivery**: Aggregator integration (Zomato, Swiggy), delivery tracking
- **Loyalty**: Points, rewards, offers, feedback

### 21.5 Salon & Spa Management
- **Services**: Service menu, categories, duration, pricing, add-ons
- **Appointments**: Online booking, chair/stylist assignment, buffer time
- **Clients**: Profile, visit history, preferences, allergies, photos (before/after)
- **Packages**: Memberships, pre-paid packages, loyalty points
- **Staff**: Stylist schedules, commissions, tips, performance
- **Inventory**: Product usage, stock, retail sales
- **Billing**: Service + product billing, discounts, gift cards

### 21.6 Real Estate CRM
- **Listings**: Property catalog, media gallery, specs, map integration
- **Leads**: Lead capture (website/phone/referral), pipeline stages, source tracking
- **Site Visits**: Scheduling, visit status, feedback, follow-up
- **Brokers**: Broker network, commission structure, payouts
- **Documents**: Sale deed, agreements, NOCs, document vault
- **Marketing**: Property brochures, email campaigns, social posting
- **Analytics**: Lead conversion, broker performance, property views

### 21.7 Construction Project Management
- **Projects**: Project creation, client management, project timeline
- **BOQ**: Bill of Quantities, rate analysis, cost estimation
- **Site Updates**: Daily progress reports, photo logs, labor attendance
- **Subcontractors**: Contractor management, work orders, payments
- **Material**: Indent, purchase, consumption, wastage tracking
- **Quality**: Inspections, checklists, NCR (Non-Conformance Report)
- **Billing**: Running account bills, milestone billing, retention
- **Documents**: Drawings, approvals, contracts, safety records

### 21.8 CA / Accounting Firm Management
- **Clients**: Client master, engagement letters, contacts
- **Compliance Tasks**: GST, TDS, ITR, ROC filings with due dates
- **Calendar**: Filing calendar, deadline tracking, reminder system
- **Documents**: Document vault, client portal upload, e-sign
- **Billing**: Engagement billing, recurring billing, time tracking
- **Team**: Staff assignments, workload, review workflow
- **Reporting**: Compliance status, revenue by service, client profitability

---

## 22. AI & ATMA CAPABILITIES (Platform-Wide)

- **Smart Compose**: AI-assisted writing in Mail, Chat, Writer, Desk replies
- **OCR/Extraction**: Receipt parsing, document extraction, form auto-fill
- **Summarization**: Thread summaries, document summaries, meeting transcripts
- **Classification**: Ticket routing, expense categorization, sentiment analysis
- **Forecasting**: Revenue forecasting, inventory demand, cash flow prediction
- **Semantic Search**: Cross-app knowledge retrieval, KB search, document search
- **Voice Commands**: Dictation, voice-to-text in notes, clinical documentation
- **AI Insights**: Anomaly detection, trend analysis, recommendation engine
- **StepUp Build**: Plain-language app generation, schema/model generation, UI generation

---

## 23. SECURITY & COMPLIANCE

- **Encryption**: AES-256-GCM at rest, TLS in transit
- **Auth**: JWT sessions, password policies, 2FA/MFA, SSO (OIDC/SAML)
- **Audit**: Immutable audit trails, session logs, access logs
- **Compliance**: HIPAA-ready, GDPR-ready, India GST/medical standards
- **Data Privacy**: Tenant isolation, role-based access, data retention policies
- **Secure Dev**: Webhook verification, rate limiting, CORS, security headers
- **Vault**: Zero-knowledge password management, TOTP, health checks

---

## 24. BUILD RUNTIME & APP GENERATION

### 24.1 StepUp Build — AI App Generation Platform
- **Prompt Intake**: Natural language app idea capture
- **Planner Agent**: Intent-to-spec conversion
- **Generation Pipeline**: Schema, API, UI, test generation
- **Preview Sandbox**: Live preview before deploy
- **Deploy Targets**: Internal apps, external production apps
- **Starter Packs**:
  - Service Business OS (clinics, salons, consultancies)
  - Member Operations (gyms, clubs, subscriptions)
  - Support Portal (help desk, field service)
  - Internal Ops App (finance, HR, operations)

### 24.2 Build Runtime Components
- **Module Registry**: Appointments, Billing, Notifications, Payments, Records, Support Desk
- **Template Registry**: Website Default, Portal Default, Admin Default, Booking Launch, Billing Ops
- **Section Registry**: Hero, Feature Grid, Pricing Cards, Service Grid, Booking Form, Dashboard Metrics, Record Table, Contact CTA
- **Output Targets**: Public website, Customer portal, Backoffice app, Workflow + schema bundle

---

## 25. NOTIFICATION & MESSAGING INFRASTRUCTURE

- **Channels**: Email (SMTP), SMS (India gateways), WhatsApp Business API, In-app, Push
- **Features**: Template registry, scheduled delivery, bulk campaigns, delivery tracking
- **Compliance**: DLT registration (India), opt-out handling, bounce management
- **Cross-app**: Appointment reminders, payment receipts, follow-ups, ticket updates

---

## 26. INTEGRATION ECOSYSTEM

- **Payments**: Razorpay (primary), with adapter pattern for others
- **GST**: India GST portal adapters
- **Shipping**: Multi-provider adapter pattern
- **Meetings**: LiveKit
- **AI**: Ollama (local), Claude (cloud fallback)
- **Search**: Meilisearch, pgvector
- **Storage**: MinIO (S3-compatible)
- **Queues**: BullMQ with Redis
- **ONDC**: Catalog sync, order sync, fulfillment
- **Social**: Publishing adapters (planned)
- **OTAs**: Hotel channel manager adapters (planned)

---

## 27. MOBILE & OFFLINE CAPABILITIES

- **Mobile App**: Cross-platform (Android/iOS), critical workflow access
- **Offline Mode**: Local data persistence, queue actions, sync when online
- **Push Notifications**: Appointment reminders, ticket updates, approvals
- **Device Capabilities**: Camera (receipt scan, photo upload), GPS (attendance, field service)
- **QR/Barcode**: Check-in, inventory, attendance

---

*End of Complete Feature List for StepUp Business OS*
