## 2026-05-27 - Insecure ID Generation with Math.random()
**Vulnerability:** Weak random generation used for IDs, API keys previews, and event IDs.
**Learning:** Historically, Math.random() was widely used for unique IDs, which is not cryptographically secure.
**Prevention:** Strict usage of crypto.randomBytes for generating any sensitive identifier.
