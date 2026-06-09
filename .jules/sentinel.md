## 2024-06-09 - Fix timing attack vulnerability in admin authentication
**Vulnerability:** Admin password verification used simple string comparison (`!==`), allowing timing attacks to guess the password byte by byte.
**Learning:** Standard equality operators fail fast on mismatch, leaking the length of the matching prefix through response time differences.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects of pre-validated equal lengths for comparing cryptographic secrets, passwords, or tokens.
