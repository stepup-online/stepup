## 2024-05-15 - Insecure ID/Token Generation
**Vulnerability:** Several modules use `Math.random().toString(36)` to generate IDs and tokens (e.g. `apps/api/src/modules/agents/agents.service.ts`, `settings.service.ts`, `field-service.service.ts`, `skills.service.ts`, `meet.service.ts`, `realtime.ts`).
**Learning:** `Math.random()` is not cryptographically secure and can be predictable, leading to token collisions, predictable IDs or tokens which might be guessable.
**Prevention:** Use `crypto.randomBytes` or `crypto.randomUUID` for generating unique identifiers and tokens.
