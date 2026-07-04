## YYYY-MM-DD - Timing attacks on HMAC comparison
**Vulnerability:** Found insecure comparisons of HMAC signatures and TOTP codes using strictly `===`.
**Learning:** Comparing authentication tokens or HMACs with `===` returns early when characters do not match, introducing timing attacks that can leak the secret one byte at a time.
**Prevention:** Convert the strings to `Buffer` and use `crypto.timingSafeEqual` after comparing their byte lengths.
