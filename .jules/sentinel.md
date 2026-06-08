## 2024-06-08 - Prevent Timing Attacks in Razorpay Webhook Signature Verification
**Vulnerability:** Razorpay webhook signature verification was using a simple string comparison (`===`), which is susceptible to timing attacks.
**Learning:** Cryptographic signatures must always be compared using constant-time operations like `timingSafeEqual` with equal-length buffers to prevent leaking information about the expected signature.
**Prevention:** Use `timingSafeEqual` from `node:crypto` with `Buffer` objects, ensuring the buffers are checked for equal length before comparison.
