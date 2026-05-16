## 2024-03-05 - Replace insecure Math.random() usage for sensitive IDs and tokens
**Vulnerability:** Weak random number generation using `Math.random()` was used for sensitive identifiers (API key previews, work order IDs, tokens, room slugs).
**Learning:** `Math.random()` is not cryptographically secure and can be predicted, opening the system up to collision and enumeration attacks. It was used as a convenient way to generate random string fragments.
**Prevention:** Always use a cryptographically secure pseudo-random number generator (CSPRNG) like `crypto.randomBytes` or `crypto.randomUUID` for sensitive tokens, IDs, and secrets.
