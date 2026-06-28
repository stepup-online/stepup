## YYYY-MM-DD - Timing Attack Vulnerability in TOTP Verification
**Vulnerability:** TOTP codes were being compared using standard string equality (`===`).
**Learning:** Standard string equality (`===`) is vulnerable to timing attacks, as the time taken to compare strings depends on the number of matching characters. This can allow an attacker to guess the TOTP code character by character.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` to compare sensitive codes, tokens, passwords, or signatures. Ensure that the buffers being compared have the exact same length before calling `timingSafeEqual` to avoid a Denial-of-Service (DoS) vulnerability via crashing.
