## 2026-05-22 - Insecure Math.random() Usage
**Vulnerability:** Found multiple instances of `Math.random()` being used to generate IDs, slugs, and tokens in various services.
**Learning:** Historically, `Math.random()` was used for quick string generation, but it is cryptographically insecure and predictable.
**Prevention:** Always use cryptographically secure random number generators like `randomBytes` from `node:crypto` for generating unique identifiers.
