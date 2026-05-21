## 2024-05-24 - Widespread Math.random() usage for IDs and tokens
**Vulnerability:** Weak random number generation using Math.random() for sensitive identifiers like event IDs, room slugs, execution IDs, API key previews, field service numbers, and agent IDs.
**Learning:** Legacy insecure generation methods were used repeatedly across modules, risking predictable sequences and potential enumeration or token collision attacks.
**Prevention:** Always use cryptographically secure generators like crypto.randomBytes() or crypto.randomUUID() for sensitive unique tokens and IDs.
