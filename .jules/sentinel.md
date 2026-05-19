## 2026-05-19 - Replace insecure Math.random() with cryptographically secure generation
**Vulnerability:** Found multiple instances across API modules where Math.random() was used to generate API key previews, event IDs, execution IDs, and room slugs.
**Learning:** Historically, Math.random() was used for convenience in string generation, but it is not cryptographically secure and can be predictable.
**Prevention:** Strict enforcement to use node:crypto's randomBytes or randomUUID for generating identifiers and sensitive strings.
