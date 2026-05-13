## 2026-05-13 - Insecure Random Number Generation for IDs/Tokens
**Vulnerability:** Widespread use of `Math.random()` across multiple services (agents, settings, field-service, skills, meet, realtime) to generate unique IDs, slugs, and access tokens.
**Learning:** `Math.random()` is not cryptographically secure and can be predictable, which is a vulnerability when generating authentication tokens or pseudo-random identifiers.
**Prevention:** Always use cryptographically secure generators like `crypto.randomBytes` or `crypto.randomUUID` for sensitive generation, such as `randomBytes(4).toString('hex')`.
