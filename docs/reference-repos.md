# StepUp Reference Repos

This folder tracks the upstream repos cloned into `references/` to guide StepUp implementation.

## Status

- Cloned locally: `57`
- Primary location: `C:\Users\HP\Downloads\stepupdev\references`
- Purpose: architecture study only, not code copy/paste

## Communication

- `emailengine`
- `Mailspring`
- `snappymail`
- `tutanota`
- `Rocket.Chat`
- `mattermost`
- `element-web`
- `Signal-Desktop`
- `Quivr`
- `livekit`
- `client-sdk-js`
- `jitsi-meet`

## Analytics and BI

- `superset`
- `metabase`
- `grafana`
- `cube`

## Finance, ERP, Support, Marketing

- `akaunting`
- `erpnext`
- `odoo`
- `lms`
- `chatwoot`
- `zammad`
- `listmonk`

## Website, Commerce, Projects, Automation

- `grapesjs`
- `builder`
- `medusa`
- `saleor`
- `plane`
- `AppFlowy`
- `outline`
- `n8n`
- `activepieces`
- `appsmith`
- `ToolJet`
- `nocodb`
- `apitable`

## Social, Community, Security, IAM, Remote Support

- `misskey`
- `mastodon`
- `hi.events`
- `discourse`
- `bitwarden-server`
- `bitwarden-clients`
- `padloc`
- `authentik`
- `keycloak`
- `rustdesk`
- `screego-server`

## Office and Builder References

- `tiptap`
- `yjs`
- `handsontable`
- `reactgrid`
- `ai-shell`
- `developer`
- `aider`
- `documenso`
- `onlyoffice-document-builder-integration`

## Browser Reference

- `brave-browser`

## Notes

- `Quivr` was updated to use the moved upstream repo `QuivrHQ/quivr`.
- `client-sdk-js` was used instead of the old `livekit-client-sdk-js` URL.
- `listmonk` was restored from the active upstream `knadh/listmonk`.
- `onlyoffice-sdk-builder` remains as an empty stub from the stale URL in the spec. The usable replacement is `onlyoffice-document-builder-integration`.
- `gohire` could not be cloned from the referenced URL because the repository is no longer available there.
- `metabase` and `activepieces` hit Windows checkout edge cases, but the repos are present locally and still useful for architecture study.
- `brave-browser` was added as the main browser-shell reference for `StepUp Browser`.
- `odoo` was added as an additional ERP reference to complement `erpnext` and `akaunting`.

## Next Use

- Use these repos for feature pattern study, schema ideas, UI flow references, and deployment/runtime conventions.
- Do not merge upstream code directly into StepUp.
