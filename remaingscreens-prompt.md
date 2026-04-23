# Remaining Screens Prompt

Use this prompt to generate only the StepUp product screens that are still missing from the current UI zip.

## Context

You are designing UI for the `StepUp` monorepo at:

`C:\Users\HP\Downloads\attodev`

Before designing, treat these files as the product source of truth:

- `C:\Users\HP\Downloads\attodev\screen-checklist.md`
- `C:\Users\HP\Downloads\attodev\memory.md`
- `C:\Users\HP\Downloads\attodev\TODO.md`
- `C:\Users\HP\Downloads\attodev\secondagentwork.md`

The existing UI zip already covers a partial set of screens for:

- public home
- pricing
- about
- contact
- careers
- blog
- docs index
- privacy
- terms
- login / signup / invite / onboarding / password reset
- workspace home
- global search
- profile preferences
- Mail core screens
- Chat core screens
- Calendar main screen
- GST dashboard variants
- Invoicing list/editor variants
- Books ledger/journal variants

Do not regenerate those unless a missing state is explicitly requested below.

## Output rules

- Generate only the missing screens listed below.
- Preserve the StepUp visual language already visible in the provided UI pack.
- Use a dense, premium SaaS style.
- Desktop-first, but responsive.
- Strong hierarchy, real data density, realistic actions, no lorem ipsum.
- Every screen must look implementation-ready.
- Output one folder per screen with:
  - `screen.png`
  - `code.html`

## Missing screens still needed

### Covered apps that still need more screens

#### Mail

- `Mail templates and rules`
- `Mailbox settings and automation`

#### Chat

- `Room settings`
- `Moderation and ops queue`

#### Calendar

- `Calendar landing`
- `Event detail`
- `Booking and availability setup`
- `Reminder and ops queue`

#### GST

- `GST landing`
- `Tax data and reconciliation view`
- `Return preparation`
- `Filing and exception ops`

#### Invoicing

- `Invoicing landing`
- `Invoice detail timeline`
- `Collections and reminder ops`

#### Books

- `Books landing`
- `Financial statements hub`
- `Close periods and controls`

### Finance and operations apps with no full UI pack yet

#### Finance

- `Analytics landing`
- `Analytics dashboard index`
- `Analytics dashboard editor`
- `Analytics ask-your-data`
- `Analytics public share and embed`

- `Reports landing`
- `Reports definition list`
- `Reports builder and detail`
- `Reports run history`
- `Reports approvals and share ops`

- `Budget landing`
- `Budget list`
- `Budget detail`
- `Budget revision and version compare`
- `Budget control queue`

- `Bank Reconciliation landing`
- `Statement import list`
- `Reconciliation workspace`
- `Exception detail`
- `Review ops queue`

- `Spend landing`
- `Spend request queue`
- `Spend detail`
- `Policy and controls`
- `Spend analytics and finance summary`

- `Payroll landing`
- `Payroll runs list`
- `Payroll run detail`
- `Payslip and disbursement`
- `Statutory summary`

- `Billing landing`
- `Plans and pricing management`
- `Subscription detail`
- `Revenue metrics`
- `Dunning and billing ops`

- `Checkout landing`
- `Payment page list`
- `Payment page editor`
- `Public checkout page`
- `Reconciliation and follow-up ops`

#### Operations

- `Inventory landing`
- `Inventory catalog`
- `Inventory item detail`
- `Warehouse operations`
- `Replenishment and ops queue`

- `Purchase landing`
- `PO list`
- `PO detail and editor`
- `Bills and matching`
- `Vendor payment ops`

- `Manufacturing landing`
- `BOM and routing list`
- `Work orders board`
- `Work order detail`
- `Production ops`

- `Quality landing`
- `Inspection plan list`
- `Inspection execution`
- `Non-conformance detail`
- `CAPA and quality ops`

### HR apps

- `HR Core landing`
- `Employee directory`
- `Employee profile`
- `Org and admin`
- `HR reports and readiness`

- `Recruit landing`
- `Jobs and pipeline list`
- `Candidate detail`
- `Interview and offer workflow`
- `Hiring ops and reporting`

- `Attendance landing`
- `Attendance dashboard`
- `Attendance records`
- `Shift and policy setup`
- `Corrections and payroll-sync ops`

- `Leave landing`
- `Leave dashboard`
- `Leave request detail`
- `Policy and holiday setup`
- `Leave ops and reporting`

- `Appraisals landing`
- `Review cycle list`
- `Review form and detail`
- `Calibration workspace`
- `Cycle analytics`

- `Learning landing`
- `Course catalog`
- `Course detail`
- `Learner execution screen`
- `Learning ops and reporting`

### Support and collaboration apps

- `Desk landing`
- `Ticket queue`
- `Ticket detail`
- `Assignment and follow-up ops`
- `Desk policy and automation settings`

- `Knowledge Base landing`
- `Article list`
- `Article editor`
- `Public help center`
- `Editorial insights and ops`

- `Live Chat landing`
- `Inbox list`
- `Conversation detail`
- `Widget and inbox settings`
- `Chat ops screen`

- `Field Service landing`
- `Work order board`
- `Dispatch screen`
- `Work order detail`
- `Field ops queue`

- `Survey landing`
- `Survey list`
- `Survey builder`
- `Response analytics`
- `Survey ops`

- `Documents landing`
- `Document tree and list`
- `Document editor`
- `Public share page`
- `Document ops and readiness`

- `Projects landing`
- `Portfolio and project list`
- `Project detail`
- `Task detail`
- `Planning and resource ops`

- `Timesheets landing`
- `Time entry list`
- `Entry detail`
- `Approval and lock-period screen`
- `Timesheet reports`

### Marketing and web apps

- `Campaigns landing`
- `Campaign list`
- `Campaign editor`
- `Audience and segments`
- `Performance and deliverability ops`

- `SMS and WhatsApp landing`
- `Template registry`
- `Campaign and send screen`
- `Delivery detail`
- `Compliance and analytics ops`

- `Social Media landing`
- `Content calendar`
- `Post composer`
- `Engagement inbox`
- `Social analytics`

- `Events landing`
- `Event list`
- `Event setup and detail`
- `Registration and attendee management`
- `Event ops and follow-up`

- `Website Builder landing`
- `Site and page index`
- `Page builder`
- `Theme and settings`
- `Publish and release`

- `Store landing`
- `Catalog management`
- `Product detail and editor`
- `Orders and fulfillment`
- `Commerce ops`

- `Booking landing`
- `Service and slot catalog`
- `Public booking flow`
- `Booking detail`
- `Booking admin and ops`

- `Landing Page product landing`
- `Landing page list`
- `Landing page builder`
- `Public lead-capture page`
- `CRO and experiment ops`

- `Page Sense landing`
- `Tracking setup`
- `Heatmaps and replay index`
- `Funnels and insights`
- `Optimization ops`

- `Webinar landing`
- `Webinar list`
- `Webinar setup and detail`
- `Live webinar host screen`
- `Webinar analytics and follow-up`

### Builder, data, and platform apps

- `Tables landing`
- `Base and table list`
- `Table view and records`
- `Schema and generated API settings`
- `Public form and automation ops`

- `Automate landing`
- `Workflow list`
- `Workflow builder`
- `Run history and debug`
- `Governance and templates`

- `Studio landing`
- `Generated apps list`
- `Screen builder`
- `Data and permissions binding`
- `Publish and runtime review`

- `Build landing`
- `Prompt intake`
- `Planner and generation view`
- `Preview and test`
- `Deploy and publish`

- `Sites landing`
- `Site list`
- `Site detail`
- `Release and publish pipeline`
- `Site runtime ops`

- `Flow landing`
- `Flow list`
- `Trigger-action builder`
- `Execution logs`
- `Connector and template settings`

- `Settings landing`
- `Company profile`
- `Roles and permissions`
- `Integrations, API keys, webhooks`
- `Audit and config history`

- `Admin Console landing`
- `Tenant list`
- `Tenant detail`
- `Platform health`
- `Governance and reporting`

### Social, security, and long-tail collaboration apps

- `Space landing`
- `Feed home`
- `Space detail`
- `Post detail and composer`
- `Moderation and analytics`

- `Pulse landing`
- `Pulse campaign list`
- `Pulse builder`
- `Response insights`
- `Pulse ops`

- `Vault landing`
- `Vault list`
- `Vault item detail`
- `Security health`
- `Vault policy and audit`

- `Directory landing`
- `User directory`
- `Identity detail`
- `SSO and provisioning`
- `Policy ops`

- `Assist landing`
- `Session queue`
- `Session detail`
- `Device and unattended-host screen`
- `Assist ops`

- `Writer landing`
- `Writer document list`
- `Writer editor`
- `Review and tracked changes`
- `Templates and exports`

- `Sheet landing`
- `Workbook list`
- `Workbook grid`
- `Analysis and charting`
- `Collaboration and export`

- `Show landing`
- `Deck list`
- `Slide editor`
- `Presenter and review mode`
- `Template and publish settings`

- `Sign landing`
- `Request list`
- `Template and document prep`
- `Signer experience`
- `Audit and compliance`

- `Notebook landing`
- `Note list`
- `Note editor`
- `Search and organization`
- `Notebook review`

- `Todo landing`
- `Task list`
- `Task detail`
- `Planning and My Day`
- `Todo review`

- `Voice landing`
- `Voice project list`
- `Dictation and generation workspace`
- `Render detail`
- `Voice ops`

- `Music landing`
- `Track and project list`
- `Music generation workspace`
- `Track detail`
- `Music ops`

- `ATMA landing`
- `Memory and source curation`
- `Grounded prompt workspace`
- `Retrieval debug`
- `ATMA ops`

- `Mobile landing`
- `Device list`
- `Device detail`
- `Critical mobile actions`
- `Mobile ops`

### Verticals

- `School landing`
- `Student and class dashboard`
- `Student detail`
- `Academic operations`
- `School admin and parent-portal ops`

- `Clinic or Hospital landing`
- `Patient and appointment dashboard`
- `Patient detail`
- `Consultation and visit screen`
- `Clinical ops`

- `Hotel landing`
- `Reservation board`
- `Reservation detail`
- `Front desk and housekeeping`
- `Revenue and OTA ops`

- `Restaurant landing`
- `Table and service dashboard`
- `Order entry screen`
- `Kitchen and service queue`
- `Restaurant ops`

- `Real Estate landing`
- `Listings and lead dashboard`
- `Listing detail`
- `Lead and site-visit workflow`
- `Broker and offer ops`

- `CA Firm landing`
- `Client dashboard`
- `Client detail`
- `Filing task workflow`
- `Firm ops`

- `Salon landing`
- `Booking dashboard`
- `Client detail`
- `Appointment and service execution`
- `Salon ops`

- `Construction landing`
- `Project dashboard`
- `Project and site detail`
- `Site update workflow`
- `Construction ops`

- `Gym landing`
- `Member dashboard`
- `Member detail`
- `Check-in and membership workflow`
- `Gym ops`

### Legal and unique apps

- `MCP Server landing`
- `Tool registry`
- `Auth and permissions`
- `Invocation logs`
- `MCP admin`

- `Contracts landing`
- `Contract list`
- `Contract editor and detail`
- `Approval and signature workflow`
- `Contract ops`

- `Pocket landing`
- `Pocket founder dashboard`
- `Business drilldown`
- `Brief history`
- `Pocket settings`

- `Connect landing`
- `Catalog sync`
- `Order queue`
- `Fulfillment detail`
- `Connect ops`

- `Lens landing`
- `Session list`
- `Live AR session`
- `Session review`
- `Lens ops`

- `Browser landing`
- `Browser workspace home`
- `Policy management`
- `Session and activity view`
- `Browser admin`

## Style constraints

- Keep the existing StepUp visual language from the provided pack.
- No purple bias.
- Avoid generic dribbble-style fantasy dashboards.
- Use realistic workflows, tables, filters, warnings, badges, metrics, and forms.
- Show stateful enterprise screens, not just pretty shells.
- Make every screen look ready to hand to a frontend integration agent.

