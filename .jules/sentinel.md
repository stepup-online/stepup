## YYYY-MM-DD - Prevent timing attacks in HMAC comparisons
**Vulnerability:** HMAC signatures for webhooks and payment verifications were compared using standard string equality operators (`===` or `!==`), making them susceptible to timing attacks.
**Learning:** Using standard comparison operators leaks information about the expected signature, character by character, based on the time it takes to return false.
**Prevention:** Always convert strings to Buffers and verify their length before using Node's `crypto.timingSafeEqual()` for cryptographic comparisons.
