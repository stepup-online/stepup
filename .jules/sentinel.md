## 2024-05-18 - Timing Attack Vulnerability in Signature Verification
**Vulnerability:** HMAC signatures (in checkout, advertiser, invoicing, and payments modules) are verified using simple string equality (`===` and `!==`).
**Learning:** This exposes the application to timing attacks where an attacker can determine the valid signature byte by byte by measuring the time taken for the comparison to fail.
**Prevention:** Always use `crypto.timingSafeEqual` to compare cryptographic hashes and signatures to ensure constant-time comparison.
