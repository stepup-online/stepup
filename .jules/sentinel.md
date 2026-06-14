## 2024-03-24 - Timing attack in TOTP validation
**Vulnerability:** TOTP code validation used a simple string equality check (`===`).
**Learning:** Simple string comparison (`===`) stops comparing strings as soon as a mismatch is found, meaning the time it takes to return a result depends on how many characters match. This timing difference can be measured and used to guess the expected string, character by character (a timing attack).
**Prevention:** Use `node:crypto`'s `timingSafeEqual` with `Buffer` objects to compare sensitive strings. Ensure buffer lengths are verified as identical before using `timingSafeEqual` to avoid errors.
