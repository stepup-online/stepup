## 2024-03-24 - Prevent Timing Attacks in Signature/Code Verification
**Vulnerability:** HMAC signatures and TOTP codes were verified using simple string equality (`===`), which is vulnerable to timing attacks.
**Learning:** String equality operators return early upon the first mismatched character, allowing an attacker to guess a token character-by-character based on the time it takes for the verification to fail.
**Prevention:** Always use `crypto.timingSafeEqual` when comparing sensitive values like signatures, tokens, or TOTP codes. Ensure both compared strings are converted to Buffers of the exact same length.
