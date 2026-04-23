from __future__ import annotations

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output" / "pdf" / "StepUp_Build_Blueprint_From_References.pdf"


def build_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="CoverTitle",
            parent=styles["Title"],
            fontName="Helvetica-Bold",
            fontSize=24,
            leading=30,
            textColor=colors.HexColor("#13315C"),
            alignment=TA_CENTER,
            spaceAfter=18,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CoverSub",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=11,
            leading=16,
            textColor=colors.HexColor("#3D5A80"),
            alignment=TA_CENTER,
            spaceAfter=8,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SectionTitle",
            parent=styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=colors.HexColor("#0B2545"),
            spaceBefore=10,
            spaceAfter=10,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SubTitle",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=15,
            textColor=colors.HexColor("#134074"),
            spaceBefore=8,
            spaceAfter=6,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BodySmall",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=13,
            textColor=colors.HexColor("#222222"),
            alignment=TA_LEFT,
            spaceAfter=5,
        )
    )
    styles.add(
        ParagraphStyle(
            name="BulletSmall",
            parent=styles["BodyText"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=12.5,
            leftIndent=12,
            firstLineIndent=-8,
            bulletIndent=0,
            spaceAfter=3,
        )
    )
    return styles


def p(text: str, style: str, styles):
    return Paragraph(text.replace("\n", "<br/>"), styles[style])


def bullets(items, styles):
    flow = []
    for item in items:
        flow.append(Paragraph(f"- {item}", styles["BulletSmall"]))
    return flow


def detail_blocks(items, styles, ref_label, body_label):
    flow = []
    for item in items:
        flow.append(Paragraph(item["title"], styles["SubTitle"]))
        flow.append(Paragraph(f"<b>{ref_label}:</b> {item['refs']}", styles["BodySmall"]))
        flow.append(Paragraph(f"<b>{body_label}:</b> {item['body']}", styles["BodySmall"]))
        flow.append(Spacer(1, 0.05 * inch))
    return flow


def table(data, col_widths, styles, header_bg="#0B2545", body_bg="#F8FAFC"):
    header_style = ParagraphStyle(
        "TableHeader",
        parent=styles["BodySmall"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=10,
        textColor=colors.white,
    )
    cell_style = ParagraphStyle(
        "TableCell",
        parent=styles["BodySmall"],
        fontName="Helvetica",
        fontSize=7.8,
        leading=9.5,
        textColor=colors.HexColor("#1F2937"),
    )
    wrapped = []
    for r_idx, row in enumerate(data):
        wrapped_row = []
        for cell in row:
            text = str(cell).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            wrapped_row.append(Paragraph(text, header_style if r_idx == 0 else cell_style))
        wrapped.append(wrapped_row)
    tbl = Table(wrapped, colWidths=col_widths, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(header_bg)),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor(body_bg)),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#F8FAFC"), colors.white]),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#A9BCD0")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#C7D5E0")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return tbl


def draw_header_footer(canvas, doc):
    canvas.saveState()
    width, height = A4
    canvas.setStrokeColor(colors.HexColor("#A9BCD0"))
    canvas.setLineWidth(0.5)
    canvas.line(doc.leftMargin, height - 34, width - doc.rightMargin, height - 34)
    canvas.setFont("Helvetica-Bold", 9)
    canvas.setFillColor(colors.HexColor("#0B2545"))
    canvas.drawString(doc.leftMargin, height - 26, "StepUp Build Blueprint From Reference Repositories")
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#4A4A4A"))
    canvas.drawRightString(width - doc.rightMargin, 20, f"Page {doc.page}")
    canvas.drawString(doc.leftMargin, 20, "Source: StepUp Complete Feature List 2026 + studied reference repos")
    canvas.restoreState()


def repo_mapping_rows():
    return [
        ["StepUp Area", "Primary Reference Repos", "How To Use Them"],
        [
            "Mail, inbox, composer",
            "Mailspring, SnappyMail, EmailEngine, TipTap",
            "Use EmailEngine as mail API layer, Mailspring and SnappyMail for inbox UX ideas, and TipTap for rich compose flows.",
        ],
        [
            "Chat, channels, encrypted messaging",
            "Rocket.Chat, Mattermost, Signal-Desktop, Element-Web",
            "Use Rocket.Chat and Mattermost for workspace chat and moderation patterns; study Signal for secure messaging models; use Element for realtime client architecture.",
        ],
        [
            "Meet, webinar, realtime media",
            "LiveKit, Jitsi Meet",
            "Build meetings and webinars on LiveKit; use Jitsi for room UX, device handling, moderation, and conferencing patterns.",
        ],
        [
            "Browser and vault",
            "Brave Browser, Bitwarden Clients, Bitwarden Server, Padloc",
            "Use Brave for Chromium shell and privacy patterns; use Bitwarden and Padloc for zero-knowledge vault, autofill, and sync models.",
        ],
        [
            "Analytics and BI",
            "Metabase, Superset, Grafana, Cube, Handsontable, ReactGrid",
            "Use Metabase and Superset for self-service analytics patterns, Cube for semantic layer ideas, and Handsontable/ReactGrid for spreadsheet-like data exploration.",
        ],
        [
            "ERP, finance, payroll, operations",
            "Odoo, ERPNext, Akaunting",
            "Use Odoo and ERPNext for deep ERP domain modeling, workflows, and master data; use Akaunting for simpler accounting UX and billing flows.",
        ],
        [
            "CRM, internal tools, sales ops",
            "Appsmith, ToolJet, Plane",
            "Use Appsmith and ToolJet for business app builder patterns, and Plane for project and execution UX that can feed CRM and services work.",
        ],
        [
            "Helpdesk and customer support",
            "Chatwoot, Zammad, Discourse, Outline",
            "Use Chatwoot and Zammad for omnichannel ticketing; use Discourse and Outline as references for customer and internal knowledge bases.",
        ],
        [
            "Marketing and campaigns",
            "Listmonk, Chatwoot, Hi.Events",
            "Use Listmonk for campaigns and subscriber flows, Chatwoot for customer touchpoints, and Hi.Events for event registration and webinar-adjacent journeys.",
        ],
        [
            "Website, pages, commerce",
            "GrapesJS, Builder, Saleor, Medusa, NocoDB, APITable",
            "Use GrapesJS and Builder for visual site/page editing; Saleor and Medusa for headless commerce; NocoDB/APITable for no-code data surfaces.",
        ],
        [
            "Docs, notes, office suite, knowledge",
            "AppFlowy, TipTap, Yjs, Outline, ONLYOFFICE integration",
            "Use Yjs and TipTap for realtime editing; AppFlowy and Outline for structured docs and collaboration; ONLYOFFICE examples for document conversion and office features.",
        ],
        [
            "Automation, build agents, AI tooling",
            "n8n, Activepieces, Aider, ai-shell, developer, Quivr",
            "Use n8n and Activepieces for workflow orchestration and connectors; use Aider, developer, and ai-shell for StepUp Build agent interaction ideas; use Quivr for AI knowledge retrieval patterns.",
        ],
        [
            "Community and social layer",
            "Discourse, Mastodon, Misskey",
            "Use Discourse for threaded community and knowledge-sharing, and Mastodon/Misskey for social feed mechanics, reactions, and federation-inspired content models.",
        ],
        [
            "Identity, SSO, security",
            "Authentik, Keycloak, Defguard, Headscale, Firezone, wg-easy",
            "Use Authentik and Keycloak for identity core and SSO; Defguard for WireGuard plus MFA; Headscale for device networking control plane; Firezone for zero-trust access; wg-easy for simple admin UX.",
        ],
        [
            "Remote support and desktop control",
            "RustDesk, Screego Server",
            "Use RustDesk for remote assist architecture and Screego for browser-based screen sharing flows.",
        ],
    ]


def build_story():
    styles = build_styles()
    story = []

    story.append(Spacer(1, 1.6 * inch))
    story.append(p("StepUp Build Blueprint From Reference Repositories", "CoverTitle", styles))
    story.append(
        p(
        "A practical build document for turning the StepUp 2026 feature list into an implementable product plan using the studied open-source reference repos.",
            "CoverSub",
            styles,
        )
    )
    story.append(
        p(
        "Prepared from: StepUp_Complete_Feature_List_2026.pdf and the reference repos inside the local /references workspace directory.",
            "CoverSub",
            styles,
        )
    )
    story.append(Spacer(1, 0.35 * inch))
    story.extend(
        bullets(
            [
                "Goal: identify what must be built, what can be borrowed, and what should be integrated instead of reinvented.",
                "Scope: platform foundation, app modules, repo mapping, architecture decisions, delivery phases, and build staffing/infra needs.",
                "Recommendation: ship StepUp as one platform with shared identity, search, AI, files, notifications, billing, and audit layers; do not build 76 siloed apps.",
            ],
            styles,
        )
    )
    story.append(PageBreak())

    story.append(p("1. Executive Build Strategy", "SectionTitle", styles))
    story.append(
        p(
            "StepUp is too broad to build as 76 isolated products. The correct approach is a shared multi-tenant platform with a small number of reusable foundations: identity, permissions, audit logs, notifications, search, file storage, realtime collaboration, AI orchestration, payment rails, and integration connectors. Each app then becomes a bounded module on top of the same platform contracts.",
            "BodySmall",
            styles,
        )
    )
    story.extend(
        bullets(
            [
                "Base stack from the StepUp feature list is still sensible: Fastify or Nest-like Node services, TypeScript, PostgreSQL, Redis, BullMQ, Next.js, Tailwind, Yjs, MinIO, Meilisearch, pgvector, LiveKit, Ollama.",
                "Reference repos should be used as architecture patterns, UX benchmarks, domain model references, and selective component inspirations, not copied wholesale into one codebase.",
                "Priority should be platform-first, then the highest value app clusters: communication, CRM/support, finance, docs/tables/projects, analytics, identity/vault/browser, and automation.",
            ],
            styles,
        )
    )

    story.append(p("2. Non-Negotiable Foundations", "SectionTitle", styles))
    foundations = [
        ["Foundation", "What StepUp Must Have From Day 1"],
        ["Tenant isolation", "Tenant ID on every record, scoped jobs, scoped files, scoped vectors, scoped realtime channels."],
        ["Identity and access", "OIDC, SAML, SCIM, MFA, session control, RBAC matrix, device trust, audit events."],
        ["Unified data model", "Common objects for users, orgs, contacts, accounts, files, comments, tasks, activities, approvals, and custom fields."],
        ["Search and retrieval", "Meilisearch for keyword search, pgvector for semantic lookup, one search bar across all apps."],
        ["Realtime layer", "Yjs for collaborative docs/tables and WebSocket or LiveKit channels for presence, chat, and events."],
        ["AI layer", "ATMA service for chat, retrieval, OCR, summarization, generation, workflows, and action execution with tool safety."],
        ["Files and media", "MinIO object store, signed URLs, virus scanning, preview generation, recording storage, document OCR."],
        ["Workflow backbone", "BullMQ workers, job retries, idempotency, webhooks, event bus, and automation runtime."],
        ["Observability", "Structured logs, metrics, tracing, tenant-aware alerts, feature flagging, and safe rollouts."],
    ]
    story.append(table(foundations, [1.55 * inch, 4.95 * inch], styles))

    story.append(Spacer(1, 0.18 * inch))
    story.append(p("3. Reference Repo Mapping", "SectionTitle", styles))
    story.append(
        p(
            "The list below shows which references matter most for each StepUp Area and exactly how to use them.",
            "BodySmall",
            styles,
        )
    )
    repo_blocks = [{"title": row[0], "refs": row[1], "body": row[2]} for row in repo_mapping_rows()[1:]]
    story.extend(detail_blocks(repo_blocks, styles, "Primary references", "How to use them"))
    story.append(PageBreak())

    story.append(p("4. Recommended Product Architecture", "SectionTitle", styles))
    story.extend(
        bullets(
            [
                "Gateway layer: API gateway plus tenant-aware auth middleware, rate limiting, audit logging, and request tracing.",
                "Core services: identity, org/directory, billing, notifications, search, files, AI orchestration, workflow runtime, reporting, and integration hub.",
                "Domain services: communication, CRM, finance, HR, support, marketing, projects, commerce, contracts, inventory, and vertical modules.",
                "Realtime services: chat events, doc presence, collaborative editing, LiveKit sessions, browser/vault sync, and activity streams.",
                "Client apps: Next.js web app, browser extension, Electron desktop shells where needed, React Native or Expo mobile app, and a Chromium-based StepUp Browser shell later.",
            ],
            styles,
        )
    )

    service_blocks = [
        {"title": "Identity", "refs": "Authentik and Keycloak", "body": "Start from mature identity patterns, but keep StepUp Directory as an owned domain with tenant-specific roles, session rules, and device trust."},
        {"title": "Vault", "refs": "Bitwarden Clients, Bitwarden Server, Padloc", "body": "Use zero-knowledge encryption, organization vaults, item sharing, browser autofill, and breach-checking patterns as the base for StepUp Vault."},
        {"title": "Communication", "refs": "EmailEngine, LiveKit, Rocket.Chat, Mattermost, Signal", "body": "Build mail, meet, and chat on proven transport and room patterns while keeping StepUp-specific CRM, support, and AI integrations in-house."},
        {"title": "Analytics", "refs": "Cube, Metabase, Superset, Grafana", "body": "Create one semantic layer and shared dashboard model that can be embedded across finance, CRM, support, HR, and operations."},
        {"title": "ERP and Finance", "refs": "Odoo, ERPNext, Akaunting", "body": "Reuse those repos for domain modeling and workflow depth instead of inventing ledgers, GST, payroll, procurement, and inventory logic from zero."},
        {"title": "Automation", "refs": "n8n and Activepieces", "body": "Use node-runtime and connector patterns for StepUp Automate, and expose a safer simplified trigger-action surface for StepUp Flow."},
        {"title": "Docs and office", "refs": "TipTap, Yjs, Outline, AppFlowy", "body": "Use one collaborative editor and shared content model across writer, docs, notes, contracts, knowledge base, and comments."},
    ]
    story.extend(detail_blocks(service_blocks, styles, "Reference model", "Recommended build"))

    story.append(p("5. Build Order By Wave", "SectionTitle", styles))
    build_blocks = [
        {"title": "Wave 0", "refs": "Platform core", "body": "Identity, tenants, RBAC, audit, files, search, AI service, notifications, billing, and the design system. Everything else depends on this."},
        {"title": "Wave 1", "refs": "Daily-use work apps", "body": "Mail, Chat, Meet, Calendar, CRM, Desk, Projects, Documents, and Tables. This creates an immediate business OS narrative."},
        {"title": "Wave 2", "refs": "India-first operations", "body": "Books, GST, Payroll, Inventory, Purchase, POS, Reports, and Analytics. This is where StepUp starts becoming hard to replace."},
        {"title": "Wave 3", "refs": "Growth and people", "body": "Campaigns, website builder, store, booking, contracts, sign, HR core, ATS, and LMS."},
        {"title": "Wave 4", "refs": "Strategic differentiators", "body": "Vault, Directory, Browser, Assist, Lens, ONDC, Build, MCP server, and advanced verticals after the core platform is proven."},
    ]
    story.extend(detail_blocks(build_blocks, styles, "Focus", "Why this wave"))

    story.append(Spacer(1, 0.15 * inch))
    story.extend(
        bullets(
            [
                "Do not start with the StepUp Browser before identity, vault, CRM, and platform APIs are stable.",
                "Do not start manufacturing, PMS, hospital, restaurant, and construction verticals before the generic ERP and workflow core is working.",
                "Do not promise all 76 apps in v1; promise a staged rollout with one common experience.",
            ],
            styles,
        )
    )
    story.append(PageBreak())

    story.append(p("6. Module-Level Build Guidance", "SectionTitle", styles))
    module_blocks = [
        {"title": "Communication Suite", "refs": "Build in-house: unified inbox, customer-linked threads, AI summary, chat-business workflows, meeting summaries, and shared calendar events.", "body": "Learn from EmailEngine API design, Mailspring inbox UX, Rocket.Chat channel patterns, LiveKit media flows, and TipTap composer behavior."},
        {"title": "Browser + Vault + Directory", "refs": "Build in-house: StepUp-specific SSO, CRM sidebar, vault autofill, policy controls, and business-aware browser integration.", "body": "Learn from Brave privacy features, Bitwarden zero-knowledge architecture, Authentik and Keycloak identity patterns, and Defguard or Firezone secure access models."},
        {"title": "Analytics + Reports", "refs": "Build in-house: shared semantic model, NL-to-chart, embedded dashboards, scheduled reporting, and India-centric business reporting.", "body": "Learn from Metabase question flows, Superset dashboard breadth, Grafana paneling, and Cube semantic layer design."},
        {"title": "Finance + ERP", "refs": "Build in-house: India-first GST, payroll, accounting workflows, approvals, payment rails, ledgers, and reconciliations.", "body": "Learn from Odoo and ERPNext for ERP depth and from Akaunting for clean accounting and billing experiences."},
        {"title": "Projects + Docs + Tables", "refs": "Build in-house: one collaborative editor and data model spanning docs, records, comments, tasks, templates, and exports.", "body": "Learn from AppFlowy, Outline, Yjs, TipTap, NocoDB, APITable, Handsontable, and ReactGrid."},
        {"title": "Automation + Build + MCP", "refs": "Build in-house: agent-safe tool runtime, tenant-scoped actions, code generation workflow, approval gates, and app marketplace.", "body": "Learn from n8n execution model, Activepieces connectors, Aider and developer agent UX, and Quivr retrieval patterns."},
    ]
    story.extend(detail_blocks(module_blocks, styles, "What to build in-house", "What to learn from references"))

    story.append(p("7. Engineering Requirements", "SectionTitle", styles))
    story.extend(
        bullets(
            [
                "Core platform team: identity/security, platform backend, frontend shell/design system, AI/runtime, and DevOps/SRE.",
                "Domain pod structure: communication, finance/ERP, CRM/support, docs/data, marketing/commerce, browser/vault/security.",
                "Every pod must own API contracts, UI flows, observability, and migration-safe rollout plans.",
                "Need rigorous product design system from day 1; otherwise 76 modules become visually fragmented and expensive to maintain.",
                "Need seeded demo tenants, reference datasets, and end-to-end smoke tests across core flows before sales demos.",
            ],
            styles,
        )
    )

    infra = [
        ["Area", "Needed Capability"],
        ["Hosting", "India-hosted production regions, private networking, staging, ephemeral preview environments."],
        ["Database", "PostgreSQL HA, row-level tenant patterns, backups, encrypted snapshots, migration safety."],
        ["Queueing", "Redis and BullMQ with dead-letter handling and dashboard visibility."],
        ["Search", "Meilisearch plus pgvector pipelines with tenant-safe indexing and reindex jobs."],
        ["Media", "LiveKit cluster, recording workers, object storage lifecycle policies, transcoding pipeline."],
        ["AI", "Ollama-serving cluster for local-first models plus cloud fallback orchestration and cost controls."],
        ["Browser/vault", "Extension distribution, secure secrets lifecycle, client-side key derivation, browser policy sync."],
        ["Compliance", "Audit logs, DLP posture, encryption, legal retention policies, export and deletion workflows."],
    ]
    story.append(table(infra, [1.25 * inch, 5.25 * inch], styles))

    story.append(PageBreak())
    story.append(p("8. Build Risks And How To Reduce Them", "SectionTitle", styles))
    story.extend(
        bullets(
            [
        "Risk: trying to clone every reference repo feature-for-feature. Mitigation: define StepUp-native platform primitives first and treat references as pattern libraries.",
                "Risk: finance and ERP modules becoming implementation-heavy. Mitigation: model those domains from Odoo/ERPNext early and keep strict domain ownership.",
                "Risk: browser and vault work absorbing the roadmap. Mitigation: ship browser integration in phases: extension first, managed Chromium shell later.",
                "Risk: AI features becoming unreliable and unsafe. Mitigation: force tool permissions, audit every AI action, add human approval for destructive operations.",
                "Risk: UX fragmentation across 76 modules. Mitigation: one design system, one navigation model, one search model, one command palette, one notification center.",
                "Risk: performance collapse under realtime and search workloads. Mitigation: separate write-heavy, search-heavy, and media-heavy services; test multi-tenant load early.",
            ],
            styles,
        )
    )

    story.append(p("9. Recommended First-Year Deliverable", "SectionTitle", styles))
    story.append(
        p(
            "The strongest first commercial version is not all 76 apps. It is an integrated StepUp Core bundle: Mail, Chat, Meet, Calendar, CRM, Desk, Projects, Documents, Tables, Books, GST, Analytics, Directory, Vault, Automate, and ATMA. This bundle already competes credibly in the market while preserving room for the Browser, ONDC, verticals, and advanced AI build systems as later strategic layers.",
            "BodySmall",
            styles,
        )
    )
    story.extend(
        bullets(
            [
                "Best leverage references for v1: EmailEngine, Rocket.Chat, LiveKit, TipTap, Yjs, Plane, Outline, NocoDB, Metabase, Odoo, ERPNext, Authentik, Bitwarden, n8n.",
                "Best differentiators to postpone until the core is stable: StepUp Browser, Lens, Pocket score, ONDC, hospital/PMS/restaurant verticals, and full StepUp Build marketplace.",
                "If engineering capacity is limited, use one north-star rule: anything not shared across multiple apps should not become a platform dependency too early.",
            ],
            styles,
        )
    )

    story.append(p("10. Final Recommendation", "SectionTitle", styles))
    story.append(
        p(
            "Build StepUp as one coherent business operating system with strong platform primitives and opinionated shared UX. Use the studied repositories as deep references by capability: communication, ERP, analytics, docs, automation, identity, browser, and secure access. The winning move is not to out-feature every single product at launch. The winning move is to ship one tightly integrated stack that feels dramatically simpler than using ten separate tools.",
            "BodySmall",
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
        title="StepUp Build Blueprint From Reference Repositories",
        author="Codex",
    )
    story = build_story()
    doc.build(story, onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    print(OUTPUT)


if __name__ == "__main__":
    main()
