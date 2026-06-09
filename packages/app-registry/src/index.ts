import type {
  AppCategory,
  BuildModuleDefinition,
  BuildRuntimeRegistry,
  BuildSectionDefinition,
  BuildStarterPack,
  BuildTemplateDefinition,
  RegistrySummary,
  StepUpApp
} from "@stepup/types";

export const appCategories: AppCategory[] = [
  { id: "communication", name: "Communication", description: "Mail, chat, meetings, and scheduling." },
  { id: "analytics", name: "Analytics", description: "Dashboards, reporting, and intelligence." },
  { id: "finance", name: "Finance", description: "Accounting, tax, payroll, and money movement." },
  { id: "operations", name: "Operations", description: "Inventory, procurement, manufacturing, and quality." },
  { id: "hr", name: "HR", description: "People, hiring, attendance, leave, and learning." },
  { id: "support", name: "Support", description: "Tickets, knowledge, live chat, field service, and surveys." },
  { id: "marketing", name: "Marketing", description: "Campaigns, messaging, social, and events." },
  { id: "website-commerce", name: "Website & Commerce", description: "Websites, store, and bookings." },
  { id: "projects", name: "Projects", description: "Projects, time, and collaborative docs." },
  { id: "automation", name: "Automation", description: "Workflow, low-code, and data apps." },
  { id: "verticals", name: "Verticals", description: "Industry-specific business systems." },
  { id: "admin", name: "Admin", description: "Admin console, settings, and mobile." },
  { id: "social", name: "Social", description: "Internal and community social products." },
  { id: "security", name: "Security & IT", description: "Vault, directory, and remote support." },
  { id: "finance-extras", name: "Finance Extras", description: "Spend, checkout, and billing." },
  { id: "marketing-extras", name: "Marketing Extras", description: "Webinar, CRO, and landing pages." },
  { id: "collaboration-extras", name: "Collaboration Extras", description: "Office suite and personal productivity." },
  { id: "developer-platform", name: "Developer Platform", description: "App generation, MCP, and flow." },
  { id: "legal", name: "Legal", description: "Contracts and compliance flows." },
  { id: "unique", name: "Unique Differentiators", description: "Pocket, ONDC, AR assistance, and platform-native differentiators." }
];

const createApp = (
  id: number,
  code: string,
  slug: string,
  name: string,
  tagline: string,
  description: string,
  categoryId: string,
  initialFocus: string[]
): StepUpApp => ({
  id,
  code,
  slug,
  name,
  tagline,
  description,
  categoryId,
  status:
    id <= 10 ||
    slug === "space" ||
    slug === "pulse" ||
    slug === "desk" ||
    slug === "build" ||
    slug === "mail" ||
    slug === "chat" ||
    slug === "meet" ||
    slug === "calendar" ||
    slug === "analytics" ||
    slug === "reports" ||
    slug === "books" ||
    slug === "gst" ||
    slug === "invoicing" ||
    slug === "payroll" ||
    slug === "spend" ||
    slug === "budget" ||
    slug === "bank-recon" ||
    slug === "inventory" ||
    slug === "purchase" ||
    slug === "manufacturing" ||
    slug === "quality" ||
    slug === "automate" ||
    slug === "flow" ||
    slug === "hr-core" ||
    slug === "recruit" ||
    slug === "attendance" ||
    slug === "leave" ||
    slug === "appraisals" ||
    slug === "learning" ||
    slug === "writer" ||
    slug === "sheet" ||
    slug === "show" ||
    slug === "sign" ||
    slug === "notebook" ||
    slug === "todo" ||
    slug === "timesheets" ||
    slug === "studio" ||
    slug === "admin-console" ||
    slug === "settings" ||
    slug === "mobile" ||
    slug === "sms-whatsapp" ||
    slug === "social-media" ||
    slug === "webinar" ||
    slug === "gym" ||
    slug === "hospital" ||
    slug === "hotel" ||
    slug === "school" ||
    slug === "restaurant" ||
    slug === "real-estate" ||
    slug === "ca-firm" ||
    slug === "salon" ||
    slug === "construction" ||
    slug === "voice" ||
    slug === "music" ||
    slug === "checkout" ||
    slug === "billing" ||
    slug === "landing-page" ||
    slug === "page-sense" ||
    slug === "browser" ||
    slug === "connect" ||
    slug === "lens" ||
    slug === "pocket"
      ? "foundation"
      : "planned",
  initialFocus
});

export const appRegistry: StepUpApp[] = [
  createApp(1, "APP 01", "mail", "StepUp Mail", "AI-first business mail", "Unified business email with IMAP, SMTP, templates, snooze, search, and AI assistance.", "communication", ["Account connectivity", "Inbox sync", "Threading", "Composer", "AI smart reply"]),
  createApp(2, "APP 02", "chat", "StepUp Chat", "Encrypted business messaging", "Secure direct messages, groups, channels, media, and customer conversations.", "communication", ["Room model", "Realtime transport", "E2E key exchange", "Media pipeline", "Business inbox"]),
  createApp(3, "APP 03", "meet", "StepUp Meet", "Browser-native HD meetings", "Meeting rooms, screen share, transcription, recording, and calendar-linked sessions.", "communication", ["LiveKit integration", "Meeting auth", "Recording flow", "Transcript jobs", "Responsive UI"]),
  createApp(4, "APP 04", "calendar", "StepUp Calendar", "Shared scheduling and resources", "Personal and team calendars, recurring events, booking, and meeting links.", "communication", ["Calendar model", "RRULE support", "Availability", "Meet links", "Reminder jobs"]),
  createApp(5, "APP 05", "analytics", "StepUp Analytics", "Self-service BI", "Dashboards, widgets, saved queries, forecasts, and ask-your-data flows.", "analytics", ["Dashboard schema", "Widget rendering", "Query builder", "Native data adapters", "AI insights"]),
  createApp(6, "APP 06", "reports", "StepUp Reports", "Scheduled reports engine", "Report templates, exports, scheduling, and delivery history.", "analytics", ["Report templates", "Export jobs", "Delivery queue", "History", "Secure sharing"]),
  createApp(7, "APP 07", "books", "StepUp Books", "Accounting core", "Double-entry accounting, statements, ledgers, and automated postings.", "finance", ["Chart of accounts", "Journal engine", "Statements", "Imports", "AI finance assistant"]),
  createApp(8, "APP 08", "gst", "StepUp GST", "India GST compliance", "GST filing prep, reconciliation, e-invoice, and e-way bill workflows.", "finance", ["GST masters", "Return generation", "Portal adapters", "Reconciliation", "Liability reports"]),
  createApp(9, "APP 09", "invoicing", "StepUp Invoicing", "Invoice lifecycle and collections", "GST-ready invoicing, payment links, reminders, and receivables workflows.", "finance", ["Invoice model", "Tax calculation", "Payment collection", "Reminders", "Books sync"]),
  createApp(10, "APP 10", "payroll", "StepUp Payroll", "Payroll for Indian businesses", "Salary structures, statutory calculations, payslips, and payroll exports.", "finance", ["Salary rules", "Payroll runs", "Payslips", "Form outputs", "Books posting"]),
  createApp(11, "APP 11", "spend", "StepUp Spend", "Corporate spend management", "Cards, limits, reimbursements, OCR matching, policy controls, and analytics.", "finance", ["Card controls", "Expense workflow", "OCR matching", "Policies", "Books sync"]),
  createApp(12, "APP 12", "budget", "StepUp Budget", "Budget planning and controls", "Department budgets, limits, approvals, and variance analysis.", "finance", ["Budget periods", "Allocations", "Approvals", "Variance reporting", "Alerts"]),
  createApp(13, "APP 13", "bank-recon", "StepUp Bank Reconciliation", "Bank feed and reconciliation", "Bank statement imports, auto-matching, and exception queues.", "finance", ["Statement import", "Matching rules", "Exceptions", "Books sync", "Audit trail"]),
  createApp(14, "APP 14", "inventory", "StepUp Inventory", "Warehouse and stock operations", "Products, variants, warehouses, valuation, transfers, and barcode workflows.", "operations", ["Product model", "Stock ledger", "Warehouses", "Barcode flows", "Reorder alerts"]),
  createApp(15, "APP 15", "purchase", "StepUp Purchase", "Procurement and vendor control", "RFQs, POs, receipts, matching, and vendor management.", "operations", ["Vendor master", "PO lifecycle", "GRN", "3-way match", "Approval flow"]),
  createApp(16, "APP 16", "manufacturing", "StepUp Manufacturing", "MRP and production execution", "BOMs, work orders, routing, capacity, and maintenance planning.", "operations", ["BOM model", "Work orders", "Capacity planning", "Quality gates", "Maintenance"]),
  createApp(17, "APP 17", "quality", "StepUp Quality", "Quality inspections and controls", "Incoming, in-process, and outbound quality workflows and reports.", "operations", ["Inspection plans", "Checklists", "Defects", "CAPA", "Reports"]),
  createApp(18, "APP 18", "hr-core", "StepUp HR Core", "Employee master and org structure", "People records, departments, documents, and lifecycle workflows.", "hr", ["Employee record", "Org chart", "Documents", "Lifecycle states", "Directory sync"]),
  createApp(19, "APP 19", "recruit", "StepUp Recruit", "Hiring pipeline", "Jobs, applications, interviews, parsing, and offer generation.", "hr", ["Jobs", "Candidates", "Interview scheduling", "Resume extraction", "Offer docs"]),
  createApp(20, "APP 20", "attendance", "StepUp Attendance", "GPS and biometric attendance", "Attendance capture across mobile, browser, QR, and device integrations.", "hr", ["Clock events", "Geofencing", "Shifts", "Regularization", "Payroll sync"]),
  createApp(21, "APP 21", "leave", "StepUp Leave", "Leave planning and balances", "Policies, balances, approvals, holidays, and attendance sync.", "hr", ["Leave policies", "Requests", "Balances", "Approvals", "Holiday calendars"]),
  createApp(22, "APP 22", "appraisals", "StepUp Appraisals", "Performance reviews", "Goals, review cycles, feedback, calibration, and growth plans.", "hr", ["Review cycles", "Goal setting", "Feedback", "Ratings", "Reports"]),
  createApp(23, "APP 23", "learning", "StepUp Learning", "LMS for the workforce", "Courses, quizzes, assignments, certificates, and learning analytics.", "hr", ["Course model", "Lesson delivery", "Quiz engine", "Certificates", "Assignments"]),
  createApp(24, "APP 24", "desk", "StepUp Desk", "Omnichannel support desk", "Tickets, SLAs, assignment, surveys, portals, and AI reply help.", "support", ["Ticket model", "SLA jobs", "Inboxes", "CSAT", "Semantic suggestions"]),
  createApp(25, "APP 25", "knowledge-base", "StepUp Knowledge Base", "Searchable support knowledge", "Public and internal articles, versions, SEO, and semantic retrieval.", "support", ["Article editor", "Taxonomy", "Semantic search", "Feedback", "Desk suggestions"]),
  createApp(26, "APP 26", "live-chat", "StepUp Live Chat", "Embeddable site chat", "Website widget with bot handoff, visitor context, and desk routing.", "support", ["Widget", "Visitor model", "Routing", "After-hours replies", "Desk conversion"]),
  createApp(27, "APP 27", "field-service", "StepUp Field Service", "Mobile-first service ops", "Scheduling, dispatch, work orders, parts, and field execution.", "support", ["Work orders", "Dispatching", "Mobile actions", "Parts usage", "Customer updates"]),
  createApp(28, "APP 28", "survey", "StepUp Survey", "Customer and employee survey engine", "Reusable survey builder, templates, and analytics for support and HR flows.", "support", ["Question builder", "Response model", "Templates", "Reports", "Embeds"]),
  createApp(29, "APP 29", "campaigns", "StepUp Campaigns", "Email campaigns and journeys", "Lists, templates, sequences, personalization, and deliverability.", "marketing", ["Audience model", "Composer", "Sequences", "Analytics", "Compliance"]),
  createApp(30, "APP 30", "sms-whatsapp", "StepUp SMS & WhatsApp Marketing", "Bulk messaging for India", "DLT templates, WhatsApp messaging, and delivery analytics.", "marketing", ["Template registry", "Gateway adapters", "Compliance windows", "Reports", "Conversation routing"]),
  createApp(31, "APP 31", "social-media", "StepUp Social Media Manager", "Social publishing and inbox", "Publishing, scheduling, analytics, and engagement response tools.", "marketing", ["Connectors", "Calendar", "Composer", "Inbox", "Analytics"]),
  createApp(32, "APP 32", "events", "StepUp Events", "Event and event-marketing hub", "Events, registrations, reminders, and event-community workflows.", "marketing", ["Event setup", "Registration", "Reminders", "Ticketing", "Analytics"]),
  createApp(33, "APP 33", "website-builder", "StepUp Website Builder", "Visual website builder", "Drag-drop pages, SEO, forms, blog, and commerce hooks.", "website-commerce", ["Page model", "Block library", "Theme settings", "SEO", "Publish flow"]),
  createApp(34, "APP 34", "store", "StepUp Store", "Full eCommerce", "Catalog, checkout, shipping, fulfillment, returns, and B2B features.", "website-commerce", ["Catalog", "Cart and checkout", "Orders", "Shipping adapters", "Reviews"]),
  createApp(35, "APP 35", "booking", "StepUp Booking", "Appointments and scheduling", "Booking pages, availability, reminders, payments, and video appointments.", "website-commerce", ["Services", "Availability", "Checkout", "Reminders", "Calendar sync"]),
  createApp(36, "APP 36", "projects", "StepUp Projects", "Task and project execution", "Boards, list, timeline, dependencies, and AI task breakdowns.", "projects", ["Project model", "Task model", "Views", "Activity log", "Attachments"]),
  createApp(37, "APP 37", "timesheets", "StepUp Timesheets", "Time tracking and approvals", "Timers, manual logs, approvals, billable time, and reports.", "projects", ["Timer", "Entries", "Approvals", "Billing export", "Summaries"]),
  createApp(38, "APP 38", "documents", "StepUp Documents", "Collaborative docs and wiki", "Nested pages, comments, history, search, and public sharing.", "projects", ["Page tree", "Block editor", "Versioning", "Comments", "Search"]),
  createApp(39, "APP 39", "automate", "StepUp Automate", "Advanced workflow automation", "A workflow orchestration platform aimed at n8n and Zapier class capability, with visual builders, triggers, actions, conditions, execution history, templates, connectors, and governance.", "automation", ["Workflow schema", "Execution engine", "Template library", "Retry model", "Debug views"]),
  createApp(40, "APP 40", "studio", "StepUp Studio", "Low-code internal app builder", "Drag-drop app builder for internal UIs against StepUp and external data.", "automation", ["Screen schema", "Data bindings", "Component library", "Deploy flow", "Permissions"]),
  createApp(41, "APP 41", "tables", "StepUp Tables", "Spreadsheet-backed database apps", "Airtable-like tables, views, forms, and generated APIs.", "automation", ["Table schema", "Field types", "Views", "Forms", "Auto API"]),
  createApp(42, "APP 42", "school", "School Management", "Education operations suite", "Students, fees, attendance, exams, parent portal, and communication.", "verticals", ["Student records", "Fees", "Attendance", "Exams", "Parent portal"]),
  createApp(43, "APP 43", "hospital", "Clinic / Hospital Management", "Healthcare operations", "Patients, appointments, EMR, labs, pharmacy, and billing.", "verticals", ["Patient records", "Appointments", "EMR", "Lab flow", "Billing"]),
  createApp(44, "APP 44", "hotel", "Hotel / PMS", "Property operations and billing", "Reservations, check-in, room ops, OTA sync, and invoicing.", "verticals", ["Room inventory", "Reservations", "Front desk", "Housekeeping", "OTA adapters"]),
  createApp(45, "APP 45", "restaurant", "Restaurant Management", "POS and restaurant operations", "Menus, tables, KOT, delivery channels, and loyalty.", "verticals", ["Menu", "Tables", "Orders", "KOT", "Billing"]),
  createApp(46, "APP 46", "real-estate", "Real Estate CRM", "Property sales and broker workflows", "Listings, leads, site visits, documents, and commissions.", "verticals", ["Listings", "Leads", "Visits", "Docs", "Commissions"]),
  createApp(47, "APP 47", "ca-firm", "CA / Accounting Firm Management", "Compliance and client delivery", "Client tracking, deadlines, billing, and document vaults.", "verticals", ["Clients", "Compliance tasks", "Calendar", "Docs", "Billing"]),
  createApp(48, "APP 48", "salon", "Salon & Spa Management", "Appointments and memberships", "Service menus, bookings, memberships, commissions, and loyalty.", "verticals", ["Services", "Bookings", "Memberships", "Commissions", "Profiles"]),
  createApp(49, "APP 49", "construction", "Construction Project Management", "Site execution and BOQ tracking", "BOQ, subcontractors, material use, quality, and billing milestones.", "verticals", ["BOQ", "Site progress", "Material tracking", "Quality", "Milestones"]),
  createApp(79, "APP 79", "gym", "Gym Management", "Memberships, attendance, trainers, and billing", "Gym website, member portal, plans, attendance, and front-desk operations.", "verticals", ["Plans", "Members", "Check-ins", "Payments", "Portal"]),
  createApp(50, "APP 50", "admin-console", "StepUp Admin Console", "Super admin control plane", "Tenant lifecycle, usage, flags, billing, health, and impersonation.", "admin", ["Tenant model", "Usage metering", "Plan controls", "Flags", "Health"]),
  createApp(51, "APP 51", "settings", "StepUp Settings", "Tenant configuration center", "Company profile, roles, integrations, API keys, webhooks, and audit.", "admin", ["Company settings", "Roles and permissions", "Integrations", "API keys", "Audit viewer"]),
  createApp(52, "APP 52", "mobile", "StepUp Mobile App", "Mobile command center", "Cross-platform mobile experience for critical StepUp workflows.", "admin", ["Auth", "Offline state", "Push notifications", "Critical modules", "Device capabilities"]),
  createApp(53, "APP 53", "space", "StepUp Space", "Internal and community social network", "Feeds, spaces, kudos, stories, moderation, and community monetization.", "social", ["Feed model", "Reactions and comments", "Kudos", "Announcements", "Community spaces"]),
  createApp(54, "APP 54", "pulse", "StepUp Pulse", "Surveys and engagement", "Pulse checks, eNPS, survey builder, anonymized analytics, and AI theme summaries.", "social", ["Survey builder", "Response model", "Anonymous mode", "Trend analytics", "Scheduled delivery"]),
  createApp(55, "APP 55", "vault", "StepUp Vault", "Zero-knowledge password manager", "Encrypted vault items, sharing, health checks, TOTP, and audit visibility.", "security", ["Client-side crypto contract", "Vault item model", "Sharing keys", "Health dashboard", "Access logs"]),
  createApp(56, "APP 56", "directory", "StepUp Directory", "Identity and SSO control plane", "Directory, SSO, SCIM, MFA, conditional access, and lifecycle flows.", "security", ["User directory", "MFA and sessions", "OIDC/SAML", "SCIM", "Policy engine"]),
  createApp(57, "APP 57", "assist", "StepUp Assist", "Remote support sessions", "Remote desktop, unattended access, recording, and transfer flows.", "security", ["Session broker", "Recording", "Audit logs", "File transfer", "Branded support"]),
  createApp(58, "APP 58", "checkout", "StepUp Checkout", "No-code payment pages", "Payment links, branded pages, GST receipts, and workflow hooks.", "finance-extras", ["Page builder", "Payment adapters", "Receipt flow", "Custom fields", "Analytics"]),
  createApp(59, "APP 59", "billing", "StepUp Billing", "Subscription billing and revenue metrics", "Plans, subscriptions, proration, dunning, metrics, and portals.", "finance-extras", ["Plans", "Subscriptions", "Usage metering", "Dunning", "Revenue metrics"]),
  createApp(60, "APP 60", "webinar", "StepUp Webinar", "Large-scale webinars", "Registration, attendee mode, Q&A, reminders, analytics, and on-demand sessions.", "marketing-extras", ["Registration", "Roles", "LiveKit webinar mode", "Recording", "CRM sync"]),
  createApp(61, "APP 61", "landing-page", "StepUp Landing Page", "High-converting landing pages", "AI-generated pages, A/B testing, heatmaps, and CRM capture.", "marketing-extras", ["Page generation", "A/B testing", "Forms", "Dynamic text", "ROI analytics"]),
  createApp(62, "APP 62", "page-sense", "StepUp Page Sense", "CRO and product analytics", "Heatmaps, recordings, funnels, testing, and AI drop-off insights.", "marketing-extras", ["Tracking script", "Heatmaps", "Funnels", "Session replay", "Insights"]),
  createApp(63, "APP 63", "writer", "StepUp Writer", "Collaborative word processor", "Real-time editing, tracked changes, comments, templates, and exports.", "collaboration-extras", ["Document editor", "Collaboration", "Track changes", "Comments", "Exports"]),
  createApp(64, "APP 64", "sheet", "StepUp Sheet", "Collaborative spreadsheet", "Functions, charts, pivot tables, imports, and live StepUp data connections.", "collaboration-extras", ["Grid engine", "Formula layer", "Collaboration", "Charts", "Imports"]),
  createApp(65, "APP 65", "show", "StepUp Show", "Presentation builder", "Slide editor, templates, collaboration, exports, and AI-generated decks.", "collaboration-extras", ["Slide schema", "Blocks", "Templates", "Exports", "AI deck generation"]),
  createApp(66, "APP 66", "sign", "StepUp Sign", "E-signature workflows", "Signature requests, Aadhaar eSign adapters, reminders, and audit trails.", "collaboration-extras", ["Document fields", "Signer flows", "Audit trail", "Templates", "Provider adapters"]),
  createApp(67, "APP 67", "notebook", "StepUp Notebook", "Personal note capture", "Cards, reminders, search, sync, and AI note summarization.", "collaboration-extras", ["Note cards", "Rich note types", "Search", "Reminders", "Offline sync"]),
  createApp(68, "APP 68", "todo", "StepUp Todo", "Personal task system", "Natural language task capture, recurring tasks, reminders, and shared lists.", "collaboration-extras", ["Task parser", "My Day", "Recurring rules", "Reminders", "Calendar sync"]),
  createApp(69, "APP 69", "build", "StepUp Build", "AI app generation platform", "Plain-language app generation, sandbox previews, tests, deploys, and marketplace publishing.", "developer-platform", ["Prompt intake", "Planner agent", "Generation pipeline", "Preview sandbox", "Deploy targets"]),
  createApp(70, "APP 70", "mcp-server", "StepUp MCP Server", "StepUp as an MCP tool surface", "Expose tenant-scoped StepUp actions as MCP tools for external AI clients.", "developer-platform", ["Tool registry", "Tenant auth", "Permissions", "Rate limiting", "Audit"]),
  createApp(71, "APP 71", "flow", "StepUp Flow", "Simple integration automation", "Trigger-action automation with templates and connector library.", "developer-platform", ["Connector model", "Template library", "Trigger-action runtime", "Webhook triggers", "Background jobs"]),
  createApp(72, "APP 72", "contracts", "StepUp Contracts", "Contract lifecycle management", "Templates, clauses, approvals, e-sign, reminders, and AI clause analysis.", "legal", ["Templates", "Clause library", "Approval flow", "Lifecycle states", "Sign integration"]),
  createApp(73, "APP 73", "pocket", "StepUp Pocket", "Mobile business health score", "Single-screen founder dashboard with alerts, actions, and AI morning briefs.", "unique", ["Score engine", "Morning digest", "Role-based views", "WhatsApp delivery", "Action cards"]),
  createApp(74, "APP 74", "connect", "StepUp Connect", "ONDC commerce integration", "Publish catalog and manage ONDC orders from one StepUp workflow.", "unique", ["ONDC catalog sync", "Order sync", "Fulfillment", "GST invoicing", "Channel analytics"]),
  createApp(75, "APP 75", "lens", "StepUp Lens", "AR remote assistance", "Browser-based AR support with annotation, recording, and object recognition.", "unique", ["AR session", "Annotation layer", "Recording", "Desk integration", "AI overlays"]),
  createApp(76, "APP 76", "browser", "StepUp Browser", "Secure workspace browser", "A Chromium-based business browser with tenant profiles, workspace isolation, AI sidebar, policy controls, and deep StepUp-native workflows.", "unique", ["Chromium shell", "Profile isolation", "Policy engine", "ATMA sidebar", "StepUp deep links"]),
  createApp(77, "APP 77", "voice", "StepUp Voice", "Open voice platform for work", "An StepUp-native voice platform for dictation, speech generation, prompt-controlled delivery, multilingual output, and reusable voice workflows built on open-source foundations.", "collaboration-extras", ["Realtime dictation shell", "Voice library and presets", "Speech generation workspace", "Multilingual capture", "Provider and model orchestration"]),
  createApp(78, "APP 78", "music", "StepUp Music", "AI music generation studio", "A Suno-inspired music workspace for prompt-to-track creation, genre and mood control, lyric ideation, arrangement presets, and reusable audio concepts across the StepUp suite.", "collaboration-extras", ["Prompt-to-track workspace", "Genre and mood controls", "Lyrics concept drafting", "Track history and exports", "Model and render pipeline shell"])
];

export const appSummary: RegistrySummary = {
  totalApps: appRegistry.length,
  totalCategories: appCategories.length
};

export const buildModuleRegistry: BuildModuleDefinition[] = [
  {
    id: "module-appointments",
    moduleKey: "appointments",
    name: "Appointments",
    description: "Scheduling, availability, and appointment record flows for sites, portals, and admin workspaces.",
    dependencyKeys: ["notifications"],
    outputTargets: ["site", "portal", "admin", "workflow"],
    tags: ["booking", "calendar", "customer"]
  },
  {
    id: "module-billing",
    moduleKey: "billing",
    name: "Billing",
    description: "Plans, renewals, payment collection, and revenue visibility for generated apps.",
    dependencyKeys: ["payments"],
    outputTargets: ["portal", "admin", "workflow", "schema"],
    tags: ["finance", "subscriptions", "revenue"]
  },
  {
    id: "module-notifications",
    moduleKey: "notifications",
    name: "Notifications",
    description: "Email, SMS, WhatsApp, and in-app message orchestration for customer and ops flows.",
    dependencyKeys: [],
    outputTargets: ["portal", "admin", "workflow"],
    tags: ["messaging", "operations", "alerts"]
  },
  {
    id: "module-payments",
    moduleKey: "payments",
    name: "Payments",
    description: "Checkout, receipt capture, and settlement hooks for generated websites and portals.",
    dependencyKeys: [],
    outputTargets: ["site", "portal", "admin", "workflow"],
    tags: ["checkout", "money", "collections"]
  },
  {
    id: "module-records",
    moduleKey: "records",
    name: "Records",
    description: "Structured entity storage, CRUD screens, audit history, and search-ready data models.",
    dependencyKeys: [],
    outputTargets: ["admin", "workflow", "schema"],
    tags: ["crud", "audit", "data"]
  },
  {
    id: "module-support-desk",
    moduleKey: "support_desk",
    name: "Support Desk",
    description: "Ticket intake, SLA queues, and service recovery actions for operations and customer support.",
    dependencyKeys: ["notifications", "records"],
    outputTargets: ["portal", "admin", "workflow"],
    tags: ["support", "tickets", "service"]
  }
];

export const buildSectionRegistry: BuildSectionDefinition[] = [
  {
    id: "section-hero",
    sectionKey: "hero",
    name: "Hero",
    description: "Primary promise, CTA, and brand-first lead-in for public surfaces.",
    surfaces: ["site", "portal"],
    tags: ["conversion", "brand"]
  },
  {
    id: "section-feature-grid",
    sectionKey: "feature-grid",
    name: "Feature Grid",
    description: "Reusable feature summary cards for website and admin launch pages.",
    surfaces: ["site", "admin"],
    tags: ["product", "overview"]
  },
  {
    id: "section-pricing-cards",
    sectionKey: "pricing-cards",
    name: "Pricing Cards",
    description: "Plan comparison section with CTA blocks and billing hooks.",
    surfaces: ["site", "portal"],
    tags: ["billing", "conversion"]
  },
  {
    id: "section-service-grid",
    sectionKey: "service-grid",
    name: "Service Grid",
    description: "Catalog of offerings, services, or bundles tied to booking and inquiry flows.",
    surfaces: ["site", "portal"],
    tags: ["catalog", "sales"]
  },
  {
    id: "section-booking-form",
    sectionKey: "booking-form",
    name: "Booking Form",
    description: "Lead capture and appointment scheduling entry point.",
    surfaces: ["site", "portal"],
    tags: ["forms", "appointments"]
  },
  {
    id: "section-dashboard-metrics",
    sectionKey: "dashboard-metrics",
    name: "Dashboard Metrics",
    description: "Operational KPI cards for generated backoffice apps.",
    surfaces: ["admin", "portal"],
    tags: ["analytics", "operations"]
  },
  {
    id: "section-record-table",
    sectionKey: "record-table",
    name: "Record Table",
    description: "Reusable searchable table view for backoffice CRUD and portal queues.",
    surfaces: ["admin", "portal"],
    tags: ["crud", "lists"]
  },
  {
    id: "section-contact-cta",
    sectionKey: "contact-cta",
    name: "Contact CTA",
    description: "Contact and escalation section with tenant contact information.",
    surfaces: ["site", "portal", "admin"],
    tags: ["contact", "support"]
  }
];

export const buildTemplateRegistry: BuildTemplateDefinition[] = [
  {
    id: "template-website-default",
    templateType: "website-default",
    name: "Website Default",
    description: "A conversion-led public website shell for launch, lead capture, and service discovery.",
    surfaces: ["site"],
    sectionKeys: ["hero", "feature-grid", "service-grid", "contact-cta"],
    tags: ["website", "marketing"]
  },
  {
    id: "template-portal-default",
    templateType: "portal-default",
    name: "Portal Default",
    description: "Customer-facing portal shell for self-serve actions, bookings, and account visibility.",
    surfaces: ["portal"],
    sectionKeys: ["hero", "dashboard-metrics", "record-table", "contact-cta"],
    tags: ["portal", "self-serve"]
  },
  {
    id: "template-admin-default",
    templateType: "admin-default",
    name: "Admin Default",
    description: "Operations workspace template with metrics, record queues, and action surfaces.",
    surfaces: ["admin"],
    sectionKeys: ["dashboard-metrics", "record-table"],
    tags: ["admin", "operations"]
  },
  {
    id: "template-booking-launch",
    templateType: "booking-launch",
    name: "Booking Launch",
    description: "Lead-gen website template optimized for scheduling and service conversion.",
    surfaces: ["site", "portal"],
    sectionKeys: ["hero", "service-grid", "booking-form", "contact-cta"],
    tags: ["booking", "services"]
  },
  {
    id: "template-billing-ops",
    templateType: "billing-ops",
    name: "Billing Ops",
    description: "Admin and portal template for plans, subscriptions, collections, and account actions.",
    surfaces: ["portal", "admin"],
    sectionKeys: ["pricing-cards", "dashboard-metrics", "record-table"],
    tags: ["billing", "finance"]
  }
];

export const buildStarterPackRegistry: BuildStarterPack[] = [
  {
    id: "starter-service-business",
    name: "Service Business OS",
    description: "Launch a public website, booking flow, and backoffice for service-led teams.",
    audience: "Clinics, consultancies, salons, and field teams",
    recommendedMode: "VERTICAL_OS",
    outputKeys: ["site", "portal", "admin", "workflow", "schema"],
    moduleKeys: ["appointments", "records", "notifications", "payments"],
    templateTypes: ["website-default", "portal-default", "admin-default", "booking-launch"],
    sectionKeys: ["hero", "service-grid", "booking-form", "dashboard-metrics", "record-table", "contact-cta"]
  },
  {
    id: "starter-member-ops",
    name: "Member Operations",
    description: "Bundle membership, renewals, and customer self-serve access into one launch pack.",
    audience: "Gyms, clubs, and recurring-revenue businesses",
    recommendedMode: "VERTICAL_OS",
    outputKeys: ["site", "portal", "admin", "workflow"],
    moduleKeys: ["billing", "payments", "notifications", "records"],
    templateTypes: ["website-default", "portal-default", "billing-ops"],
    sectionKeys: ["hero", "pricing-cards", "dashboard-metrics", "record-table", "contact-cta"]
  },
  {
    id: "starter-support-portal",
    name: "Support Portal",
    description: "Stand up a customer help portal with ticket queues and operational follow-through.",
    audience: "Support, field service, and customer success teams",
    recommendedMode: "PORTAL",
    outputKeys: ["portal", "admin", "workflow"],
    moduleKeys: ["support_desk", "notifications", "records"],
    templateTypes: ["portal-default", "admin-default"],
    sectionKeys: ["hero", "dashboard-metrics", "record-table", "contact-cta"]
  },
  {
    id: "starter-internal-ops",
    name: "Internal Ops App",
    description: "Generate a backoffice-first internal app with reusable record and workflow foundations.",
    audience: "Finance, HR, operations, and admin teams",
    recommendedMode: "INTERNAL_APP",
    outputKeys: ["admin", "workflow", "schema"],
    moduleKeys: ["records", "notifications"],
    templateTypes: ["admin-default"],
    sectionKeys: ["dashboard-metrics", "record-table"]
  }
];

export const getBuildRuntimeRegistry = (): BuildRuntimeRegistry => ({
  summary: {
    moduleCount: buildModuleRegistry.length,
    templateCount: buildTemplateRegistry.length,
    sectionCount: buildSectionRegistry.length,
    starterPackCount: buildStarterPackRegistry.length
  },
  modules: buildModuleRegistry,
  templates: buildTemplateRegistry,
  sections: buildSectionRegistry,
  starterPacks: buildStarterPackRegistry
});

export const getAppBySlug = (slug: string) =>
  appRegistry.find((app) => app.slug === slug);
