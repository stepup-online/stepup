## 2025-03-08 - Fixed Weak Random Number Generation
**Vulnerability:** Found multiple instances of `Math.random().toString(36)` used to generate supposedly unique, unpredictable IDs/slugs/tokens across various API modules.
**Learning:** `Math.random()` is not cryptographically secure, meaning its outputs can be predicted by an attacker who observes enough values, compromising the integrity of random IDs and slugs.
**Prevention:** Always use cryptographically secure functions like `crypto.randomBytes` or `crypto.randomUUID` for any security-sensitive or globally unique random value generation.