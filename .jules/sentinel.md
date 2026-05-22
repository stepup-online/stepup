## 2024-05-24 - Legacy Math.random() Vulnerability
**Vulnerability:** Insecure usage of `Math.random()` to generate unique IDs, tokens, API key previews, and slugs across multiple API modules.
**Learning:** `Math.random()` is not cryptographically secure and can lead to predictable IDs, which is particularly critical for things like `keyPreview` or event tracking. The codebase historically relies on it for simple identifier generation.
**Prevention:** Strictly use cryptographically secure random number generators like `crypto.randomBytes` or `crypto.randomUUID` for generating any sensitive or unique identifiers.
