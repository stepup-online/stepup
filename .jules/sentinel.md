## 2024-05-15 - Insecure Random Number Generation
**Vulnerability:** Widespread usage of `Math.random()` to generate unique IDs, API key previews, and tokens.
**Learning:** Historical lack of strict cryptographic enforcement allowed insecure PRNGs to be used in various API modules.
**Prevention:** Strictly use cryptographically secure random number generators like `randomBytes` from `node:crypto` for sensitive identifiers and tokens.