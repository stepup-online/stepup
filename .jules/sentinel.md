## YYYY-MM-DD - Fix Timing Attacks in Signature Verification
**Vulnerability:** Signature verification using strictly equality (`===`, `!==`) is vulnerable to timing attacks. An attacker can determine the correct signature one character at a time based on the response time.
**Learning:** Cryptographic signature comparison must be done in constant time.
**Prevention:** Use `crypto.timingSafeEqual` to compare buffers safely.
