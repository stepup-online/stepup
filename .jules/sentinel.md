## 2025-02-28 - Timing Attack in Signature Verification
**Vulnerability:** Insecure string comparison used for Razorpay payment signature verification in checkout service (`signature !== expectedSignature`).
**Learning:** `===` or `!==` performs a byte-by-byte comparison that returns as soon as a mismatch is found, allowing attackers to guess the correct signature byte-by-byte by measuring the time the comparison takes (timing attack).
**Prevention:** Use `timingSafeEqual` from `node:crypto` with `Buffer` objects, and always verify their lengths match first to avoid exceptions.
