## 2025-02-24 - Timing Attacks in Signature Verification
**Vulnerability:** Weak signature verification logic used the standard equality operator (`===`) when verifying the Razorpay webhook signatures in `verifyRazorpayWebhookSignature()`.
**Learning:** Using `===` for cryptographic comparisons leaks the length of the string matches due to early return, opening up the system to timing attacks where malicious actors can incrementally discover a valid signature by measuring server response times.
**Prevention:** Implement and enforce the usage of a constant-time string comparison function, like `secureCompare` which hashes the strings to fixed lengths and then compares them with Node.js's native `crypto.timingSafeEqual`.
