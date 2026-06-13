## 2025-02-12 - Fix Timing Attacks in Signature and Token Verification
**Vulnerability:** Cryptographic signatures (e.g., Razorpay webhooks, TOTP codes) were being compared using simple string equality (`===` or `!==`). This is vulnerable to timing attacks where an attacker can guess a valid signature/token by measuring the time it takes for the comparison to fail.
**Learning:** Using normal equality operators for secrets is a critical risk, as JS engine optimizations short-circuit the comparison upon the first non-matching character.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual(Buffer.from(a), Buffer.from(b))` for cryptographic strings or buffers. Since `timingSafeEqual` throws if the buffers are of different lengths, you must also compare their lengths first.
