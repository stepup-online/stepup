# StepUp Browser

StepUp Browser is now part of the product map as `APP 76`.

## Product direction

StepUp Browser should be treated as a hardened, business-first browser built on a Chromium-class runtime with StepUp-native controls layered on top.

It is not a simple embedded webview. The target is closer to a managed enterprise browser with deeper business workflows than Brave:

- workspace-aware browser profiles
- tenant-level policy controls
- secure tab/session isolation for departments or clients
- ATMA AI sidebar across any web page
- deep links into StepUp Mail, Chat, CRM, Desk, Documents, and Build
- built-in credential handoff from StepUp Vault
- SSO and device policy integration from StepUp Directory
- admin visibility for managed corporate browsing policies

## Initial feature pillars

1. Runtime shell
- Chromium-based shell, likely via Electron first and a native shell later if needed
- multi-profile workspace model
- tab groups and workspaces for business contexts

2. Security and identity
- enforced sign-in with StepUp Directory
- profile encryption and device trust hooks
- policy packs for downloads, extensions, sites, and data leakage controls
- optional managed browsing mode for company devices

3. StepUp-native productivity
- ATMA assistant panel on every page
- save page to StepUp Documents, Notebook, or Desk
- send current page to Chat, Mail, or CRM
- autofill and password flows from StepUp Vault

4. Admin controls
- browser policies per tenant, team, or user
- audit trail for policy changes
- remote session invalidation
- extension allowlist and denylist

5. Business differentiators
- research mode for sales and support teams
- customer 360 overlay when browsing customer websites or portals
- automatic clipping to knowledge base and contracts
- AI summaries of tabs, sessions, and research bundles

## Reference direction

Brave is a useful reference for:

- Chromium layering strategy
- profile and sync concepts
- privacy/security positioning
- browser distribution and update flows
- updater and release channel structure
- browser-service boundaries around wallet, rewards, VPN, and policy features

But StepUp Browser should lean more heavily into:

- enterprise policy control
- StepUp-first workflow integrations
- AI-native business operations
- workspace isolation and managed-device trust

## Implementation note

This should be scheduled after the current platform foundation is stronger:

- auth and directory
- vault
- desktop packaging strategy
- policy engine
- cross-app deep-link contracts

## Local reference

- Brave source reference: `C:\Users\HP\Downloads\stepupdev\references\brave-browser`
