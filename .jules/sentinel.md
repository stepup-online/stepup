## YYYY-MM-DD - [Timing Attack Vulnerability in TOTP Verification]
**Vulnerability:** Found `===` being used to verify TOTP tokens in `apps/api/src/modules/vault/vault.service.ts`.
**Learning:** Using standard equality operators for sensitive tokens can expose the application to timing attacks, allowing an attacker to guess the token based on the time taken to respond. Node.js `timingSafeEqual` requires identical buffer lengths to avoid DOS via throwing errors.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with matching length buffers when comparing cryptographic signatures, HMACs, TOTP codes, or passwords.
