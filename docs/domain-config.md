# StepUp Domain Configuration

Current public domains:

- `stepup-online.net`
- `stepup-online.info`
- `stepup-online.store`
- `stepup-online.xyz`
- `stepup-online.shop`

## Repo defaults updated

- [C:\Users\HP\Downloads\stepupdev\scripts\deploy_vps.py](C:\Users\HP\Downloads\stepupdev\scripts\deploy_vps.py)
  - nginx `server_name` includes all five domains
  - `CORS_ORIGINS` includes all five domains
- [C:\Users\HP\Downloads\stepupdev\.env.example](C:\Users\HP\Downloads\stepupdev\.env.example)
  - documents the current production domain set

## Note

This only updates repo-side defaults.
DNS still needs to point these domains to the production server before traffic will route to the app.
