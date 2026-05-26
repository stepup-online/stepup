## 2024-05-18 - Insecure Random Number Generation for Identifiers
**Vulnerability:** Found multiple uses of `Math.random().toString(36)` to generate unique identifiers (e.g., API key previews, slugs, event IDs).
**Learning:** `Math.random()` is not cryptographically secure and can be predictable, potentially leading to identifier collision or enumeration attacks, especially for sensitive items like API key previews or meeting slugs. The codebase had historical issues with this pattern.
**Prevention:** Always use cryptographically secure random number generators like `node:crypto` (`randomBytes` or `randomUUID`) for generating identifiers, tokens, and keys.
