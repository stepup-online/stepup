## 2024-05-24 - Fix insecure random generation in API Key creation
**Vulnerability:** Used Math.random() to generate API key previews.
**Learning:** Math.random() is predictable and should not be used for security-sensitive identifiers or tokens.
**Prevention:** Use cryptographically secure random number generators like crypto.randomBytes or crypto.randomUUID.
