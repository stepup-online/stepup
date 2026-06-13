## 2024-05-23 - Timing attack vulnerabilities in token verifications
**Vulnerability:** String comparison `===` and `!==` was used for sensitive tokens, signatures, and admin passwords.
**Learning:** Using simple string comparison for sensitive data is vulnerable to timing attacks as they fail fast and early, leaking string equality length.
**Prevention:** Always use `timingSafeEqual` with Buffers to securely compare sensitive strings. Ensure buffer lengths match beforehand since `timingSafeEqual` throws on mismatch.
