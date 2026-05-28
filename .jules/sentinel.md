## 2024-05-28 - Timing attacks in cryptographic signatures
**Vulnerability:** HMAC signatures and TOTP codes were verified using simple string equality (`===`).
**Learning:** This exposes the application to timing attacks where an attacker can guess the signature character by character based on the time it takes to return false.
**Prevention:** Always use `crypto.timingSafeEqual` to compare cryptographic hashes and secrets.
