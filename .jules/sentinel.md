## 2026-05-19 - Timing Safe Signature Verification
**Vulnerability:** HMAC signatures were verified using simple string equality (===), exposing the application to timing attacks.
**Learning:** Simple string comparison operators short-circuit on the first mismatched character, allowing attackers to guess the valid signature byte by byte by measuring response times.
**Prevention:** Always use `crypto.timingSafeEqual` to verify HMAC signatures, ensuring constant-time comparison. Compare the `byteLength` of the constructed `Buffer` objects before calling the function to avoid runtime errors.
