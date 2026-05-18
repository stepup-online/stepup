## 2024-03-24 - Cryptographically Secure Random Number Generation
**Vulnerability:** Weak random number generation using `Math.random()` for IDs, slugs, and keys across multiple API services.
**Learning:** `Math.random()` is predictable and not cryptographically secure, which could lead to ID/slug collision or predictability, especially for sensitive items like API keys previews and room slugs.
**Prevention:** Always use `crypto.randomBytes()` or `crypto.randomUUID()` for generating sensitive identifiers and random strings.