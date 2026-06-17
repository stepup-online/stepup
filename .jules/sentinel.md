## YYYY-MM-DD - Fix Timing Attack Vulnerability in Signature Verification
**Vulnerability:** Found `===` being used to compare HMAC signatures in webhook verification, which is susceptible to timing attacks.
**Learning:** Standard string equality checks short-circuit on the first mismatching character, leaking information about the signature based on response time. Node.js `timingSafeEqual` must be used.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` with length checks for comparing security-sensitive strings like HMACs, tokens, or passwords.
