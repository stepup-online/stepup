## YYYY-MM-DD - Prevent Timing Attacks and DoS in Crypto Comparisons
**Vulnerability:** HMAC signatures were compared using standard string equality (`===`), which is vulnerable to timing attacks. Using `timingSafeEqual` without checking buffer lengths can cause a DoS due to Node.js throwing a `TypeError` if lengths differ.
**Learning:** Node.js's `timingSafeEqual` requires equal-length buffers. An attacker providing an incorrectly sized payload can crash the application.
**Prevention:** Always convert strings to `Buffer` objects, ensure `buffer1.length === buffer2.length`, and then use `timingSafeEqual` for cryptographic comparisons.
