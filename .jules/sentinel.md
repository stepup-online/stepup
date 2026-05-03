## 2025-05-03 - Weak Random Number Generation
**Vulnerability:** Use of `Math.random()` for generating sensitive values like API key previews, event IDs, and work order suffixes.
**Learning:** `Math.random()` is not cryptographically secure. While some of these might be less critical, others like `keyPreview` for API keys could potentially leak information or be predictable.
**Prevention:** Always use cryptographically secure random number generators (CSPRNG) from `node:crypto` (e.g., `randomUUID`, `randomBytes`, `randomInt`) for IDs, tokens, or security-related values.
