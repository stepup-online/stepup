## 2025-02-12 - Insecure Math.random Usage for ID Generation
**Vulnerability:** Several files across the API used `Math.random().toString(36)` to generate unique identifiers (IDs, webhook slugs, etc).
**Learning:** `Math.random()` is not cryptographically secure and can lead to predictable IDs and tokens, which could be exploited in guessing attacks or brute force.
**Prevention:** Always use cryptographically secure random number generators like `crypto.randomBytes` or `crypto.randomUUID` for generating sensitive identifiers.
