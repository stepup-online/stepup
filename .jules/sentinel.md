## YYYY-MM-DD - Timing Attack Vulnerability in Signature Verification
**Vulnerability:** Webhook signatures (e.g., Razorpay) were being compared using standard string equality (`===`), making the application susceptible to timing attacks that could allow attackers to forge valid signatures.
**Learning:** Standard string comparison operators fail fast on the first mismatched character, leaking the length of the matching prefix via execution time.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with `Buffer` objects for cryptographic comparisons, and ensure strict length validation (`expected.length === actual.length`) before comparison to prevent DoS via `TypeError`.
