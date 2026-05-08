## 2025-05-08 - Fixed timing attack vulnerabilities in authentication checks
**Vulnerability:** String equality operators (`!==` and `===`) were used to compare sensitive credentials, including admin passwords, Razorpay webhook signatures, and Vault TOTP codes.
**Learning:** Using simple string equality for comparing secrets allows timing attacks, where an attacker can determine the secret by measuring the time it takes for the comparison to fail.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` (or equivalent secure comparison functions) when comparing sensitive tokens, signatures, passwords, or secrets.
