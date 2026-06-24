## YYYY-MM-DD - [Preventing Timing Attacks in Node.js]
**Vulnerability:** Found `===` being used for cryptographic comparisons (TOTP codes) in `vault.service.ts`, which makes the application vulnerable to timing attacks.
**Learning:** Standard equality operators fail fast and leak the index of the first differing character via timing differences.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects, and explicitly check buffer lengths are equal *before* comparison to prevent DoS via `TypeError`.
