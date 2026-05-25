## 2025-02-28 - Replace Math.random with crypto.randomBytes
**Vulnerability:** Weak random number generation using `Math.random` across multiple API services, such as for ID generation, API keys, and event IDs.
**Learning:** `Math.random` is not cryptographically secure and can be predictable, potentially leading to security risks where generated values must be unique and difficult to guess.
**Prevention:** Always use cryptographically secure random values (e.g. `crypto.randomBytes`) for secrets, identifiers, and sensitive data.
