## 2025-06-05 - Fix Timing Attack in TOTP Verification
**Vulnerability:** TOTP verification used simple string equality (`===`) instead of `crypto.timingSafeEqual`.
**Learning:** The simple string equality check allows attackers to perform timing attacks by analyzing the time it takes to process different input codes, potentially extracting the secret over time.
**Prevention:** Always use `timingSafeEqual` with `Buffer`s of equal length when verifying cryptographic signatures, including TOTPs and HMACs.
