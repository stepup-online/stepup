## 2024-07-04 - Fix Timing Attacks in Signature Verification
**Vulnerability:** HMAC signature comparison used standard `===` / `!==` operators.
**Learning:** String comparisons in JavaScript terminate early on the first mismatch, allowing attackers to discover the expected signature character-by-character by measuring the time taken for the comparison to fail (timing attack).
**Prevention:** Always convert strings to `Buffer` using `Buffer.from()` and compare them using `crypto.timingSafeEqual()` to ensure a constant-time comparison, first verifying that the buffers are of the same length to avoid `RangeError`.
