## 2025-05-18 - Fix timing attack in TOTP verification
**Vulnerability:** TOTP codes were compared using basic string equality (`===`).
**Learning:** This could allow an attacker to guess the correct code by measuring the time taken for the comparison to fail.
**Prevention:** Always use `crypto.timingSafeEqual` and compare `byteLength` for security-sensitive token/code comparisons.