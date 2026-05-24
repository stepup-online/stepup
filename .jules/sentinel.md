## 2025-03-09 - Insecure Randomness in Core Generators
**Vulnerability:** Weak random numbers generated using Math.random() for critical IDs and token slugs across multiple modules (agents, field-service, meet, realtime, settings, skills).
**Learning:** Math.random() is predictable and unsuitable for security-sensitive or collision-resistant identifier generation, potentially allowing attackers to predict IDs or tokens.
**Prevention:** Always use cryptographically secure random number generators like crypto.randomBytes() or crypto.randomUUID() for sensitive tokens and IDs.
