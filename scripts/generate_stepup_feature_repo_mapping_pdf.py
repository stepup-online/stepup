from __future__ import annotations

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "pdf" / "StepUp_Deep_Feature_To_Repo_Mapping.pdf"


def build_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="CoverTitle",
            parent=styles["Title"],
            fontName="Helvetica-Bold",
            fontSize=23,
            leading=28,
            textColor=colors.HexColor("#153B50"),
            alignment=TA_CENTER,
            spaceAfter=16,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CoverSub",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=10.5,
            leading=15,
            textColor=colors.HexColor("#3B5C76"),
            alignment=TA_CENTER,
            spaceAfter=6,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SectionTitle",
            parent=styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=15.5,
            leading=19,
            textColor=colors.HexColor("#0F2942"),
            spaceBefore=8,
            spaceAfter=8,
        )
    )
    styles.add(
        ParagraphStyle(
            name="FeatureTitle",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=11.5,
            leading=14,
            textColor=colors.HexColor("#1B4965"),
            spaceBefore=8,
            spaceAfter=4,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BodySmall",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=9.1,
            leading=12.3,
            textColor=colors.HexColor("#202124"),
            alignment=TA_LEFT,
            spaceAfter=3,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BulletSmall",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=9.1,
            leading=11.8,
            leftIndent=12,
            firstLineIndent=-8,
            bulletIndent=0,
            spaceAfter=2,
        )
    )
    return styles


def p(text: str, style: str, styles):
    safe = text.replace("&", "&amp;").replace("\n", "<br/>")
    return Paragraph(safe, styles[style])


def bullets(items, styles):
    return [Paragraph(f"- {item}", styles["BulletSmall"]) for item in items]


def add_feature(story, styles, title: str, refs: str, use_for: str, build: str, foundations: str):
    story.append(p(title, "FeatureTitle", styles))
    story.append(p(f"<b>Best reference repos:</b> {refs}", "BodySmall", styles))
    story.append(p(f"<b>Use them for:</b> {use_for}", "BodySmall", styles))
    story.append(p(f"<b>Build in-house:</b> {build}", "BodySmall", styles))
    story.append(p(f"<b>Platform dependencies:</b> {foundations}", "BodySmall", styles))
    story.append(Spacer(1, 0.04 * inch))


def draw_header_footer(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setStrokeColor(colors.HexColor("#BDD5EA"))
    canvas.setLineWidth(0.5)
    canvas.line(doc.leftMargin, height - 34, width - doc.rightMargin, height - 34)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.setFillColor(colors.HexColor("#153B50"))
    canvas.drawString(doc.leftMargin, height - 26, "StepUp Deep Feature To Repo Mapping")
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#4A4A4A"))
    canvas.drawString(doc.leftMargin, 20, "Source: StepUp feature list plus studied reference repos")
    canvas.drawRightString(width - doc.rightMargin, 20, f"Page {doc.page}")
    canvas.restoreState()


def build_story():
    styles = build_styles()
    story = []

    story.append(Spacer(1, 1.55 * inch))
    story.append(p("StepUp Deep Feature To Repo Mapping", "CoverTitle", styles))
    story.append(
        p(
            "A module-by-module build map showing which open-source reference repos are most useful for each major StepUp feature, how to use them, what StepUp must still build itself, and which platform foundations each feature depends on.",
            "CoverSub",
            styles,
        )
    )
    story.append(
        p(
        "Prepared from StepUp_Complete_Feature_List_2026.pdf and the repositories studied in the local /references workspace directory.",
            "CoverSub",
            styles,
        )
    )
    story.append(Spacer(1, 0.25 * inch))
    story.extend(
        bullets(
            [
                "This document treats references as architecture and product-pattern sources, not copy-paste implementations.",
                "The same feature may map to multiple repos because StepUp combines communication, ERP, AI, identity, analytics, and browser functions in one platform.",
                "Anything marked build in-house is part of StepUp's product moat and should not be delegated to a third-party product boundary.",
            ],
            styles,
        )
    )
    story.append(PageBreak())

    story.append(p("1. Platform Foundations That Support Everything", "SectionTitle", styles))
    story.extend(
        bullets(
            [
                "Identity and access: Authentik, Keycloak, Defguard, Firezone references for login, MFA, SSO, device trust, and policy enforcement.",
                "Zero-knowledge secrets and sync: Bitwarden Clients, Bitwarden Server, Padloc for encryption, sharing, and autofill patterns.",
                "Realtime presence and collaboration: Yjs, LiveKit, Rocket.Chat, Mattermost, Element-Web.",
                "Search, BI, and semantic data: Metabase, Superset, Cube, Grafana.",
                "ERP and business workflows: Odoo, ERPNext, Akaunting.",
                "Automation and app generation: n8n, Activepieces, Aider, developer, ai-shell, Quivr.",
                "Content and office editing: TipTap, AppFlowy, Outline, NocoDB, APITable, Handsontable, ReactGrid.",
                "Remote access and browser surface: Brave Browser, RustDesk, Screego Server, Headscale, wg-easy, Firezone.",
            ],
            styles,
        )
    )

    story.append(p("2. Communication Suite", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Mail",
        "EmailEngine, Mailspring, SnappyMail, TipTap",
        "Use EmailEngine for a unified IMAP/SMTP abstraction, Mailspring for desktop-grade inbox patterns, SnappyMail for webmail UX and mail settings flows, and TipTap for rich compose/editor behavior.",
        "Tenant-aware unified inbox, AI summary, smart reply, email-to-ticket/email-to-CRM actions, Indian business workflows, and shared StepUp activity timeline integration.",
        "Identity, files, search indexing, AI service, contact graph, notification service, audit trail.",
    )
    add_feature(
        story,
        styles,
        "StepUp Chat",
        "Rocket.Chat, Mattermost, Signal-Desktop, Element-Web",
        "Use Rocket.Chat and Mattermost for workspace chat, channels, moderation, assignment, reactions, and threaded operational communication; use Signal for secure-message concepts; use Element for realtime client state patterns.",
        "Customer WhatsApp relay, business labels, CRM links, internal notes, AI sentiment and summary, Hindi-English translation, and one shared StepUp identity model.",
        "Identity, realtime gateway, media/file store, notification service, AI service, audit logs, contact and account graph.",
    )
    add_feature(
        story,
        styles,
        "StepUp Meet and Webinar",
        "LiveKit, Jitsi Meet",
        "Use LiveKit as the primary media plane for meetings, webinars, recordings, and participant orchestration; use Jitsi for room controls, moderation features, breakout, and device-management UX ideas.",
        "Meeting-summary automation, CRM/customer-aware meeting context, calendar-linked meeting lifecycle, and ATMA transcription and action extraction.",
        "LiveKit cluster, object storage, calendar service, notification service, AI transcription, permissions and recording governance.",
    )
    add_feature(
        story,
        styles,
        "StepUp Calendar",
        "Plane, Outline, Google-style sync patterns from collaboration apps",
        "Use project and collaboration references mainly for linked event/task flows and shared object relationships rather than direct calendar implementation.",
        "Recurring event engine, holiday packs for India, room/resource booking, cross-module reminders, and meet-link generation with tenant policy controls.",
        "Identity, notification service, task service, meet service, iCal sync layer, audit logs.",
    )

    story.append(p("3. Browser, Vault, Directory, And Secure Access", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Browser",
        "Brave Browser, Brave Core, adblock-rust, Bitwarden Clients",
        "Use Brave for Chromium-shell structure, privacy controls, shield concepts, enterprise policies, sync ideas, and sidebar patterns; use adblock-rust for the blocking engine; use Bitwarden-style extension integration patterns for autofill.",
        "StepUp-native CRM sidebar, lead capture, mail compose from page context, ATMA sidebar, business tabs, StepUp Pulse new-tab experience, and StepUp directory policy enforcement.",
        "Identity, vault, CRM, AI sidebar service, browser sync service, policy service, search history, audit logs.",
    )
    add_feature(
        story,
        styles,
        "StepUp Vault",
        "Bitwarden Clients, Bitwarden Server, Padloc",
        "Use Bitwarden for vault domain modeling, client-side crypto flows, sharing models, browser autofill, and import paths; use Padloc for simpler product UX and team-oriented secret management patterns.",
        "StepUp-specific employee offboarding, org-scoped business credentials, browser-native StepUp flows, AI-safe secret access restrictions, and deep directory integration.",
        "Identity, device trust, secure key derivation, file store, audit logging, browser integration, org and role service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Directory",
        "Authentik, Keycloak, Defguard, Firezone",
        "Use Authentik and Keycloak for OIDC, SAML, SCIM, provisioning, policy, and MFA flows; use Defguard and Firezone for identity-plus-device or identity-plus-network control patterns.",
        "One StepUp identity graph across all 76 apps, HR-driven provisioning, Indian residency controls, role matrix UX, and browser/vault policy enforcement.",
        "User graph, tenant graph, policy engine, audit service, device posture, HR integration, session service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Assist and Secure Access",
        "RustDesk, Screego Server, Firezone, Headscale, wg-easy",
        "Use RustDesk for remote control/session flows, Screego for browser-based screen sharing, Firezone for zero-trust remote access patterns, Headscale for control-plane ideas, and wg-easy for simple WireGuard admin UX.",
        "StepUp-specific support workflows, customer session recording with compliance, chat-linked support sessions, and role-controlled remote access inside one business platform.",
        "Identity, policy engine, recording store, ticketing integration, audit logs, secure tunnel service.",
    )

    story.append(PageBreak())
    story.append(p("4. Analytics, Reports, And BI", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Analytics",
        "Metabase, Superset, Grafana, Cube, Handsontable, ReactGrid",
        "Use Metabase for self-service question and dashboard patterns, Superset for chart diversity and dashboarding, Grafana for operational panels, Cube for semantic-layer ideas, and Handsontable/ReactGrid for drill-down table UX.",
        "Cross-app business metrics model, India-first dashboards, natural-language chart creation, embedded analytics in every StepUp module, and predictive insight UX.",
        "Unified event model, semantic layer, warehouse-compatible query service, search, AI service, report scheduling, auth and row-level tenant rules.",
    )
    add_feature(
        story,
        styles,
        "StepUp Reports",
        "Metabase, Superset, Odoo, ERPNext",
        "Use BI tools for rendering and scheduling concepts, and use Odoo/ERPNext as references for financial, operational, and statutory report design.",
        "GST summaries, payroll and P&L reporting, report approvals, conditional delivery, and one report designer shared across finance, HR, CRM, and operations.",
        "Semantic layer, PDF/Excel export service, scheduler, notification service, audit logs, tenant-safe report templates.",
    )

    story.append(p("5. Finance, ERP, And Operations", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Books",
        "Odoo, ERPNext, Akaunting",
        "Use Odoo and ERPNext for chart-of-accounts structure, journal flows, reconciliation, invoice lifecycles, and accounting domain depth; use Akaunting for simpler UI ideas.",
        "India-specific accounting defaults, StepUp-wide transaction links, AI insights, and flat shared data model with CRM, payroll, inventory, and GST.",
        "Ledger engine, party master, tax engine, document store, approvals, report service, audit logs.",
    )
    add_feature(
        story,
        styles,
        "StepUp GST and Payroll",
        "ERPNext, Odoo",
        "Use ERPNext and Odoo as references for tax structures, salary components, payroll runs, employee deductions, and compliance workflows.",
        "Indian GST filing flows, E-Invoice and E-Way Bill integration, PF/ESI/TDS logic, bank export formats, and AI reconciliation helpers.",
        "Tax engine, payroll engine, employee master, document generation, workflow approvals, statutory integrations, audit trail.",
    )
    add_feature(
        story,
        styles,
        "StepUp Spend, Checkout, Billing",
        "Akaunting, Medusa, Saleor",
        "Use Akaunting for expense and invoice UX, and Medusa/Saleor for payment, checkout, order, and subscription architecture patterns.",
        "India-specific UPI and GST receipts, approval workflows, reimbursements, dunning, and business health scoring across collections and spend.",
        "Payments integration hub, invoice engine, ledger links, AI categorization, vendor/customer graph, notification service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Inventory, Purchase, Manufacturing, POS",
        "ERPNext, Odoo",
        "Use ERPNext and Odoo for warehouse models, BOMs, procurement, stock valuation, work orders, and POS synchronization patterns.",
        "StepUp-wide customer, purchase, sales, and analytics integration with Indian tax and receipt requirements, plus AI-based replenishment and anomaly insights.",
        "Item master, warehouse service, procurement workflow, accounting integration, barcode and offline sync, analytics service.",
    )

    story.append(p("6. CRM, Support, And Marketing", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp CRM",
        "Appsmith, ToolJet, Plane, Odoo, ERPNext",
        "Use ERP and internal-tools references for record layouts, Kanban pipeline behavior, workflow actions, and configurable business object handling.",
        "A single Customer 360 graph connected to mail, chat, billing, support, contracts, analytics, and website events. This must be StepUp-native and central.",
        "Contact/account/deal graph, timeline events, workflow engine, search, notification service, payments, audit logs.",
    )
    add_feature(
        story,
        styles,
        "StepUp Desk and Knowledge Base",
        "Chatwoot, Zammad, Discourse, Outline",
        "Use Chatwoot and Zammad for omnichannel inbox, assignment, SLA, canned responses, and ticket workflows; use Discourse and Outline for KB/community information architecture.",
        "Deep AI-assisted support, CRM-linked customer history, India-first support operations, and one shared content layer between KB, docs, and community.",
        "Customer graph, inbox service, SLA engine, search, vector retrieval, AI service, comments, audit logs.",
    )
    add_feature(
        story,
        styles,
        "StepUp Live Chat, Campaigns, SMS and Social",
        "Chatwoot, Listmonk, Hi.Events",
        "Use Chatwoot for chat widgets and visitor/customer conversation patterns; use Listmonk for campaign flows and segmentation ideas; use Hi.Events where event registration and reminders overlap marketing and webinar journeys.",
        "India-specific DND rules, WhatsApp and SMS orchestration, campaign AI generation, and one audience graph shared with CRM, commerce, and support.",
        "Audience service, consent/preferences, template service, scheduling engine, notification channels, analytics attribution.",
    )

    story.append(PageBreak())
    story.append(p("7. Website, Commerce, And Office Suite", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Website Builder and Landing Pages",
        "GrapesJS, Builder",
        "Use GrapesJS for drag-drop editing and component architecture; use Builder for visual CMS and content composition patterns.",
        "StepUp-native templates, CRM-connected forms, AI page generation, brand kits, campaign analytics, and one-click business module embedding.",
        "Design system, CMS/content store, asset pipeline, form service, analytics, AI generation, domain/SSL service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Store and Booking",
        "Saleor, Medusa, Hi.Events",
        "Use Saleor and Medusa for headless commerce domain patterns, checkout, orders, pricing, inventory sync, and extensibility; use Hi.Events where bookings, tickets, reminders, and payments overlap.",
        "India-first GST-compliant checkout, UPI rails, WhatsApp recovery, ONDC alignment, and a shared customer/order graph with CRM and finance.",
        "Commerce core, payment connectors, order engine, inventory integration, customer graph, notification service, analytics.",
    )
    add_feature(
        story,
        styles,
        "StepUp Writer, Documents, Knowledge Docs",
        "TipTap, Yjs, AppFlowy, Outline",
        "Use TipTap for editor primitives, Yjs for realtime collaboration, AppFlowy for structured document/productivity patterns, and Outline for company knowledge architecture.",
        "Cross-app collaborative writing, comments, approvals, CRM mail merge, AI rephrase/translate, and shared search across docs, KB, contracts, and notes.",
        "Realtime sync, versioning, permissions, file store, export service, search, AI service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Sheet, Tables, and Data Grid Experiences",
        "Handsontable, ReactGrid, NocoDB, APITable",
        "Use Handsontable and ReactGrid for spreadsheet interactions; use NocoDB and APITable for Airtable-style data app patterns, views, forms, and auto-generated APIs.",
        "One shared record model across operational tables, spreadsheet analysis, no-code workflows, and app-connected business datasets.",
        "Record service, formula engine, realtime sync, automation hooks, API generator, permissions, exports.",
    )
    add_feature(
        story,
        styles,
        "StepUp Show, Sign, Notes, Todo",
        "TipTap, Yjs, ONLYOFFICE integration examples, AppFlowy, Outline",
        "Use editor and collaboration references for content creation; use ONLYOFFICE integration examples for document generation and conversion ideas.",
        "India-valid Aadhaar eSign, StepUp-native task extraction from meetings and notes, and seamless movement between docs, contracts, CRM, and projects.",
        "Document service, task service, signature workflow, file store, AI extraction, notification service.",
    )

    story.append(p("8. Projects, Automation, AI, And Developer Platform", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Projects",
        "Plane, AppFlowy, Outline",
        "Use Plane for project, sprint, and work-management UX; use structured docs references to tie specs, discussions, and tasks together.",
        "StepUp-wide linkage between sales, support, delivery, dev workflows, and AI-generated task breakdowns from requirements.",
        "Task graph, timeline views, notifications, comments, docs integration, Git integration, AI service.",
    )
    add_feature(
        story,
        styles,
        "StepUp Automate and Flow",
        "n8n, Activepieces",
        "Use n8n for advanced workflow runtime, node graph design, executions, retries, and credentials patterns; use Activepieces for connector packaging, simple builder UX, and template thinking.",
        "Two-tier automation: technical node-graph automation plus simpler business trigger-action templates, both tenant-safe and deeply integrated with StepUp data.",
        "Workflow engine, connector framework, credential vault, audit logs, event bus, scheduler, AI failure analysis.",
    )
    add_feature(
        story,
        styles,
        "StepUp Build and MCP Server",
        "Aider, ai-shell, developer, Activepieces, n8n, Quivr",
        "Use Aider, ai-shell, and developer for coding-agent UX and code-generation interaction patterns; use automation repos for action/tool invocation models; use Quivr for knowledge retrieval and memory ideas.",
        "Agent-safe code generation, preview sandboxes, migration approvals, tenant-scoped tools, marketplace packaging, and a stable StepUp tool contract for external AI agents.",
        "AI orchestration layer, code sandboxing, workflow engine, schema management, audit logs, permissions, package registry.",
    )
    add_feature(
        story,
        styles,
        "ATMA AI Brain",
        "Quivr, Aider, developer, ai-shell, Metabase, TipTap",
        "Use Quivr for retrieval and knowledge-memory patterns, coding-agent repos for interaction models, Metabase for NL query ideas, and editor references for inline AI assist behaviors.",
        "Context-aware, screen-aware StepUp agent actions; Hindi-English voice and text; cross-module memory; safe execution; and document intelligence tuned to Indian business workflows.",
        "Vector store, model router, tool execution gateway, OCR pipeline, voice layer, audit logs, permissions, prompt/skill registry.",
    )

    story.append(PageBreak())
    story.append(p("9. Community, Verticals, And Rollout Guidance", "SectionTitle", styles))
    add_feature(
        story,
        styles,
        "StepUp Space and Pulse",
        "Discourse, Mastodon, Misskey, Outline",
        "Use Discourse for community Q&A, categories, moderation, reputation, and knowledge retention; use Mastodon and Misskey for social feed and reactions mechanics; use Outline for internal announcement and knowledge structure.",
        "One company-feed plus one external community mode with shared identity, content moderation, and ATMA summarization across both.",
        "Identity, content service, notifications, moderation tools, analytics, search, AI summarization.",
    )
    add_feature(
        story,
        styles,
        "Vertical Management Systems",
        "ERPNext, Odoo, Plane, Chatwoot, NocoDB",
        "Use ERP and workflow references as the base for vertical tailoring rather than building each vertical as a completely separate product.",
        "Keep school, clinic, hotel, restaurant, real estate, CA, salon, and construction offerings as vertical packages built on the same CRM, finance, documents, workflow, and analytics core.",
        "Industry templates, custom fields, workflow rules, reports, permissions, billing plans, marketplace packaging.",
    )

    story.append(p("10. Final Build Advice", "SectionTitle", styles))
    story.extend(
        bullets(
            [
                "Start with a shared StepUp core and add modules as packages on top of it. The references work best when they are mined for patterns, not merged blindly.",
                "For the first commercial wave, prioritize the references that reinforce one integrated business graph: Authentik, Bitwarden, EmailEngine, Rocket.Chat, LiveKit, TipTap, Yjs, Plane, NocoDB, Metabase, Odoo, ERPNext, and n8n.",
                "Treat Brave Browser, Firezone, Defguard, Headscale, RustDesk, and ONDC-related features as high-value differentiators that should be layered on a mature identity, policy, and CRM foundation.",
                "Any feature that depends on customer graph, tenant security, or AI actions must be modeled centrally, even if the visual experience is inspired by another repo.",
            ],
            styles,
        )
    )

    return story


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=40,
        rightMargin=40,
        topMargin=44,
        bottomMargin=34,
        title="StepUp Deep Feature To Repo Mapping",
        author="Codex",
    )
    doc.build(build_story(), onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    print(OUTPUT)


if __name__ == "__main__":
    main()
