# StepUp Deployment on Hostinger KVM 8

This deployment target is meant to get StepUp live on the current CPU-only VPS:

- 8 vCPU
- 32 GB RAM
- 400 GB NVMe SSD
- no GPU

It is a good fit for:

- web + API + worker
- Redis-backed background jobs
- SQLite-backed first production baseline
- light local AI through Ollama

It is not a good fit for:

- large local models such as 24B, 32B, or 70B
- premium real-time voice cloning
- music generation
- heavy concurrent AI workloads

## 1. Server packages

Install Docker and Compose plugin on the VPS.

## 2. Copy the repo

Clone the repository onto the server, then create the production env file:

```bash
cp deploy/stepup.prod.env.example deploy/stepup.prod.env
```

Fill in:

- `APP_ORIGIN`
- `API_ORIGIN`
- `CORS_ORIGINS`
- `NEXT_PUBLIC_API_BASE_URL`
- `JWT_SECRET`
- `ADVERTISER_JWT_SECRET`
- `VAULT_ENCRYPTION_KEY`
- `AD_ADMIN_PASSWORD`
- SMTP credentials
- payment credentials if needed

## 3. Recommended first production mode

Use the app without the optional Ollama service first if you want the safest launch.

Bring up the core stack:

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/stepup.prod.env up -d --build
```

If you want light local AI for ATMA later:

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/stepup.prod.env --profile ai up -d --build
docker exec -it $(docker ps -qf "ancestor=ollama/ollama:latest") ollama pull qwen2.5:7b-instruct-q4_K_M
```

## 4. Ports and reverse proxy

This compose file exposes:

- `3000` for web
- `4000` for API
- `11434` for Ollama when AI profile is enabled

For real production use, put Nginx or Caddy in front of:

- `app.example.com -> web:3000`
- `api.example.com -> api:4000`

Do not expose Redis publicly.

## 5. Persistence

Persistent data is stored in Docker volumes:

- `stepup_data` for SQLite DB and local file storage
- `redis_data` for Redis
- `ollama_data` for optional local models

Current baseline keeps SQLite in production because the Prisma schema is still configured for SQLite. This is acceptable for an early real deployment, but it is not the final architecture.

## 6. AI guidance for this server

Safe now:

- ATMA with a small quantized model
- retrieval/search assistance
- drafting/summarization
- queued transcription jobs

Not safe now:

- large long-context local models
- premium live voice
- music generation
- multiple heavy AI jobs in parallel

Recommended current Ollama model:

- `qwen2.5:7b-instruct-q4_K_M`

## 7. Operational next steps

After first deploy, the best follow-up order is:

1. Verify web/API/worker stability
2. Add reverse proxy and TLS
3. Seed admin account and test auth
4. Verify Redis-backed jobs
5. Enable light ATMA only after the core stack is stable
6. Migrate from SQLite to Postgres before calling this mature production infrastructure
