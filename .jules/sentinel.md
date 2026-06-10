## 2024-06-10 - Timing Attack Vulnerability in Signature Verification
**Vulnerability:** Comparing cryptographic signatures using standard string equality (`===`) instead of `timingSafeEqual`.
**Learning:** Standard equality operators fail fast, allowing attackers to guess signatures byte-by-byte based on response times.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects, and ensure you compare their lengths first to prevent timing attacks.
