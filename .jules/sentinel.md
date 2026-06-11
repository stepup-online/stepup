## 2024-05-23 - Timing Attack Vulnerability in Signature Verification
**Vulnerability:** Simple string equality (`===`) was used to verify Razorpay webhook signatures.
**Learning:** This exposes the application to timing attacks, allowing an attacker to incrementally guess the signature based on response times.
**Prevention:** Always use `crypto.timingSafeEqual` with `Buffer` objects of equal length when comparing cryptographic signatures, hashes, or tokens.
