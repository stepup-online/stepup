## 2024-05-24 - Fix timing attack vulnerabilities in HMAC verification
**Vulnerability:** Comparing HMAC signatures using standard string equality operators (`===` or `!==`) which are susceptible to timing attacks.
**Learning:** Cryptographic signatures must be compared in constant time to prevent attackers from guessing signatures byte-by-byte based on response times.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects of equal length when verifying signatures or tokens.
