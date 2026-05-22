## 2026-05-22 - Secure Random ID Generation
**Vulnerability:** Use of insecure Math.random() for ID, slug, and token generation.
**Learning:** Historically, Math.random() was used, which is predictable and poses security risks for sensitive identifiers.
**Prevention:** Use cryptographically secure alternatives like crypto.randomBytes() or crypto.randomUUID() for generation.
