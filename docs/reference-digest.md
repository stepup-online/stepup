# StepUp Reference Digest

This is the implementation-oriented digest of the cloned reference repos in `references/`.

It is not a file-by-file analysis of every upstream project. It is a practical architecture map built after cloning and reading the top-level or nearest meaningful README/docs entry points for the local reference set.

## Browser and platform shell

- `brave-browser`
  - Build-orchestration repo over Chromium plus `brave-core`
  - Useful for `StepUp Browser` layering strategy, release channels, updater structure, profile handling, and Chromium patch management
  - Key lesson: keep StepUp browser features in a separate business layer instead of forking browser internals everywhere

## Communication and collaboration

- `emailengine`
  - Strong reference for IMAP/SMTP orchestration and message sync mechanics
  - Useful for `StepUp Mail` backend patterns, especially account sync and message processing
- `Mailspring`
  - Useful for desktop email UX and unified inbox concepts
- `snappymail`
  - Good webmail UI and folder interaction reference
- `tutanota`
  - Useful for secure mail architecture and privacy-conscious product boundaries
- `Rocket.Chat`
  - Large chat platform reference for rooms, permissions, and extensibility
- `mattermost`
  - Good team/channel structure and enterprise messaging patterns
- `element-web`
  - Important for secure messaging UX and end-to-end encrypted collaboration concepts
- `Signal-Desktop`
  - Strongest reference for encrypted desktop messaging and key-sensitive behavior
- `livekit`
  - Core realtime media reference for `StepUp Meet` and `StepUp Webinar`
- `client-sdk-js`
  - Browser-side LiveKit integration patterns
- `jitsi-meet`
  - Meeting UI behavior and feature composition reference
- `tiptap`
  - Editor foundation for Mail composer, Documents, Writer, KB, Contracts
- `yjs`
  - Core CRDT layer for Writer, Sheet, Documents, and collaborative editing

## Analytics and dashboards

- `superset`
  - Full BI architecture reference with dashboards, charts, datasets, and permissions
- `metabase`
  - Good self-serve analytics UX and question-builder mental model
- `grafana`
  - Useful for dashboard panel systems and monitoring-oriented composition
- `cube`
  - Strong semantic-layer and metrics abstraction reference

## ERP, finance, and operations

- `akaunting`
  - Small-business accounting architecture reference
- `erpnext`
  - Broad ERP reference for accounts, stock, manufacturing, HR, and purchasing
- `odoo`
  - Very wide business-suite reference across CRM, website, inventory, projects, accounting, POS, HR, marketing, and manufacturing
  - Useful for large module boundaries and shared business primitives
- `saleor`
  - API-first commerce architecture reference
- `medusa`
  - Modular commerce and fulfillment reference
- `listmonk`
  - Email campaign and list-management reference

## Support, social, and community

- `chatwoot`
  - Strong support inbox and customer conversation reference
- `zammad`
  - Ticketing and service desk reference
- `misskey`
  - Social feed/community behavior reference
- `mastodon`
  - Large-scale social and federation architecture reference
- `hi.events`
  - Events and community flows reference
- `discourse`
  - Community discussion and moderation reference
- `Quivr`
  - RAG and AI knowledge interaction reference

## Builder, low-code, automation, data apps

- `n8n`
  - Node-based automation runtime and workflow model reference
- `activepieces`
  - Automation connector and no-code flow reference
- `appsmith`
  - Internal-app builder reference
- `ToolJet`
  - Low-code UI/data app builder reference
- `nocodb`
  - Spreadsheet/database abstraction reference
- `apitable`
  - Airtable-like data workspace reference
- `builder`
  - Visual page/content builder patterns
- `grapesjs`
  - Drag-drop website builder foundation
- `ai-shell`
  - Natural-language-to-execution patterns useful for `StepUp Build`
- `developer`
  - Small AI developer-agent reference
- `aider`
  - AI pair-programming workflow reference

## Office, docs, signatures, productivity

- `handsontable`
  - Spreadsheet engine reference for `StepUp Sheet`
- `reactgrid`
  - React-friendly spreadsheet UI reference
- `outline`
  - Docs/wiki information architecture reference
- `AppFlowy`
  - Notion-like workspace and block-based product reference
- `documenso`
  - Signature workflow and document approval reference
- `onlyoffice-document-builder-integration`
  - Practical document-builder integration reference for export/generation flows

## Security, identity, and remote access

- `bitwarden-server`
  - Vault backend and organization/security model reference
- `bitwarden-clients`
  - Browser-extension and client UX reference for password workflows
- `padloc`
  - Cleaner, simpler vault UX reference
- `authentik`
  - Modern IAM and SSO reference
- `keycloak`
  - Enterprise-grade IAM, OIDC, SAML, admin, and policy reference
- `rustdesk`
  - Remote support and remote desktop reference
- `screego-server`
  - Lightweight low-latency screen sharing reference

## What this means for StepUp

- StepUp should remain an original product, but the upstream references give us proven patterns for:
  - module boundaries
  - enterprise permissions
  - collaboration models
  - automation runtime design
  - dashboard and report architecture
  - secure identity and vault behavior
  - browser-shell layering for `StepUp Browser`
- `erpnext`, `odoo`, and `akaunting` together are the main reference trio for business-suite breadth
- `brave-browser`, `authentik`, `bitwarden`, `yjs`, `livekit`, `n8n`, and `superset` are the highest-leverage references for StepUp’s differentiating platform apps

## Known gaps or stale sources

- `gohire` was not available at the referenced URL
- `onlyoffice-sdk-builder` from the spec is stale; the working replacement is `onlyoffice-document-builder-integration`
- Some huge monorepos surface Windows checkout quirks, but their local clone state is still useful for structure and docs review
