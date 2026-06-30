## YYYY-MM-DD - [Fix Timing Attack Vulnerability in Signature Verification]
**Vulnerability:** Found multiple instances where cryptographic signatures (HMACs) were being compared using the strict equality operator (`===` or `!==`) instead of a constant-time comparison function, introducing a timing attack vulnerability.
**Learning:** Node.js `node:crypto` provides `timingSafeEqual` specifically for comparing sensitive values like signatures to prevent timing side-channel attacks.
**Prevention:** Always use `timingSafeEqual` with `Buffer` objects, ensuring they have the exact same length (`expected.length === actual.length`) before calling the function, when verifying cryptographic signatures.
