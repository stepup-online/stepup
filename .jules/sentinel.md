## 2025-03-08 - Fix Timing Attack in Webhook Verification
**Vulnerability:** HMAC signature verification for Razorpay webhooks used simple string equality (`===`) instead of a constant-time comparison function.
**Learning:** Comparing cryptographic hashes with standard string equality allows attackers to potentially forge signatures via timing attacks, as the comparison fails early on the first mismatched character.
**Prevention:** Always use `crypto.timingSafeEqual` when comparing sensitive tokens, signatures, or hashes. Ensure `Buffer` objects are constructed and their `byteLength` properties are compared before calling `timingSafeEqual`.
