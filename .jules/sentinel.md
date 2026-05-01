
## 2024-05-18 - Fix Weak PRNG Usage
**Vulnerability:** Found `Math.random()` being used to generate IDs, tokens, API key previews, and slug suffixes across multiple services.
**Learning:** `Math.random()` is not cryptographically secure and should never be used for anything sensitive like tokens, api key previews, or unique identifiers. It can be predictable.
**Prevention:** Always use cryptographically secure random number generators (PRNGs) from `node:crypto` like `randomBytes` or `randomInt` to generate secure values.
