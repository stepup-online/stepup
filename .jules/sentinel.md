## YYYY-MM-DD - [Prevent HMAC Timing Attacks]
**Vulnerability:** Cryptographic HMAC signatures for Razorpay webhooks and payment verification were compared using standard string equality (`===` / `!==`), making the system vulnerable to timing attacks.
**Learning:** Standard equality operators fail fast on the first mismatched character, allowing an attacker to determine the correct signature byte-by-byte by measuring the time taken for the comparison to fail.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects, and strictly verify that both buffers have the exact same length (`expected.length === actual.length`) before executing the comparison.
