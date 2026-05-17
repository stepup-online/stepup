## 2024-05-24 - Timing Attacks in Signature Verification
**Vulnerability:** Several places in the codebase use `===` string equality to verify HMAC signatures instead of a timing-safe equivalent.
**Learning:** This exposes the application to timing attacks where an attacker can figure out the valid signature based on the time it takes to compare the signature strings character by character.
**Prevention:** Always use `crypto.timingSafeEqual` with Buffers for verifying HMACs or cryptographic secrets.
