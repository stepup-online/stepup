## 2024-05-15 - Insecure Randomness

**Vulnerability:** Use of `Math.random()` for generating API Keys, IDs, slugs, and event IDs.
**Learning:** `Math.random()` is not a cryptographically secure random number generator (CSPRNG). Using it to generate sensitive strings like API keys or tokens makes them predictable and vulnerable to attack.
**Prevention:** Always use `randomBytes()` or `randomUUID()` from `node:crypto` when generating sensitive tokens, IDs, or keys.
