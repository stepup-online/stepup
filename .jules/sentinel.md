## 2026-05-23 - Insecure Math.random() usage
**Vulnerability:** Weak random number generation using Math.random() for tokens, slugs, and event IDs.
**Learning:** Math.random() is cryptographically insecure and predictable, which can lead to ID collisions or token predictability.
**Prevention:** Always use node:crypto randomBytes or randomUUID for generating sensitive identifiers.
