## YYYY-MM-DD - [Preventing Timing Attacks in Signature Verification]
**Vulnerability:** Used standard equality operators (`===` or `!==`) to compare cryptographic signatures (HMACs), making the application vulnerable to timing attacks.
**Learning:** Standard string comparisons stop at the first differing character, leaking information about the expected signature length and content based on response time.
**Prevention:** Always convert signatures to `Buffer` objects, explicitly check that their lengths are equal, and use `timingSafeEqual` from `node:crypto` to ensure a constant-time comparison.
