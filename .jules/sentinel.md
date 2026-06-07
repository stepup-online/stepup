## 2024-06-07 - Use timingSafeEqual for Cryptographic Comparisons
**Vulnerability:** Found multiple places in the codebase comparing HMAC signatures or cryptographic values (like TOTP codes) using the strictly-typed equality operator `===`.
**Learning:** `===` short-circuits as soon as a mismatched character is found, meaning an attacker can theoretically infer parts of a secret by measuring response times.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual(Buffer.from(a), Buffer.from(b))` when comparing MACs, signatures, password hashes, and tokens.
