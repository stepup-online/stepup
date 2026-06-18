## YYYY-MM-DD - [Timing Attack Vulnerability in Webhook Verification]
**Vulnerability:** Razorpay webhook signature verification used standard string equality (`===`) instead of a constant-time comparison.
**Learning:** Comparing cryptographic hashes using standard string comparison operators exposes the application to timing attacks, where an attacker can incrementally guess the signature by measuring the response time.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` when comparing sensitive tokens, signatures, or HMACs, and ensure both inputs are converted to Buffers of identical length before comparing.
