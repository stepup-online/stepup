## YYYY-MM-DD - Fix Timing Attack in TOTP Verification
**Vulnerability:** TOTP codes were compared using standard equality operators (`===`), which leaks information about the expected value through timing differences in the comparison.
**Learning:** In Node.js, `===` on strings fails fast on the first mismatched character. When comparing sensitive values like TOTP tokens, passwords, or cryptographic signatures, this enables timing attacks.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects for sensitive comparisons, ensuring you verify both buffers are exactly the same length before calling the function to avoid `TypeError` Denial-of-Service crashes.
