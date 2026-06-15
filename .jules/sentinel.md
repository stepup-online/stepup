## YYYY-MM-DD - [Preventing Timing Attacks in Signature Verification]
**Vulnerability:** Cryptographic signatures (like Webhook HMACs) were being compared using `===`, which is vulnerable to timing attacks.
**Learning:** Node.js `timingSafeEqual` prevents timing attacks but throws a TypeError if buffers are not of equal length, creating a DoS vector if lengths aren't checked first.
**Prevention:** Always use `timingSafeEqual` for cryptographic comparisons, ensure both sides are converted to `Buffer` objects, and strictly verify `expected.length === actual.length` before calling the function.
