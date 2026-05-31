## 2024-05-31 - [Timing attacks in HMAC and TOTP verification]
**Vulnerability:** HMAC and TOTP tokens are compared using string equality (`===`) instead of a constant-time comparison algorithm.
**Learning:** Checking cryptographic hashes and TOTP keys using `===` exposes the application to timing attacks, as attackers can guess the valid hash or key based on the time it takes the comparison to fail.
**Prevention:** Always use `crypto.timingSafeEqual` for cryptographic signatures and TOTP verification.
