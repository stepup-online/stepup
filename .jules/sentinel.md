## 2024-06-10 - Fix Timing Attack Vulnerability in Signature Verification
**Vulnerability:** Cryptographic signatures (e.g. Razorpay webhook signatures) were being compared using simple string equality (`===` / `!==`).
**Learning:** String equality comparisons return early on the first non-matching character, which allows an attacker to deduce the expected signature character by character by measuring the response time (timing attack).
**Prevention:** Always use `timingSafeEqual` from `node:crypto` with `Buffer` objects of equal length to compare cryptographic values in constant time.
