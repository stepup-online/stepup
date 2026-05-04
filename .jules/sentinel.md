## 2025-02-28 - Replace Math.random with crypto.randomBytes
**Vulnerability:** Found `Math.random()` used to generate pseudo-random strings for event IDs, slugs, and API key previews across multiple API services.
**Learning:** `Math.random()` is not cryptographically secure and can lead to predictability of generated identifiers, resulting in potential IDOR or authorization bypass.
**Prevention:** Always use cryptographically secure functions like `randomBytes` from `node:crypto` when generating identifiers, tokens, keys, or passwords.
