## YYYY-MM-DD - [Preventing Timing Attacks on TOTP Validation]
**Vulnerability:** TOTP code verification used standard string equality (`===`), making it susceptible to timing attacks.
**Learning:** Node.js standard equality operators return early upon encountering a mismatch, leaking information about the token's correctness via execution time.
**Prevention:** Always use `crypto.timingSafeEqual` with `Buffer` objects and verify that the lengths of the buffers match exactly before comparison to prevent Denial-of-Service via `TypeError`.
