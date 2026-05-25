## 2024-05-24 - Replace Insecure Math.random() Usage

**Vulnerability:** Several services (`agents.service.ts`, `settings.service.ts`, `field-service.service.ts`, `skills.service.ts`, `meet.service.ts`, `realtime.ts`) use `Math.random().toString(36)` to generate unique identifiers, slugs, API key previews, execution IDs, room slugs, and realtime event IDs.
**Learning:** `Math.random()` is not cryptographically secure and can lead to predictable IDs, which is a significant security risk for API keys or identifiers used for access control (e.g., room slugs).
**Prevention:** Use cryptographically secure random number generators (CSPRNG) like `crypto.randomBytes` or `crypto.randomUUID` for generating sensitive or unique identifiers.
