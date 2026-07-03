## 2024-05-24 - Fix Timing Attack in Webhook Signature Verification
**Vulnerability:** Razorpay webhook signatures were compared using standard string equality (`===`).
**Learning:** Standard string equality checks return as soon as a mismatch is found, allowing attackers to guess the valid signature character-by-character by measuring the time taken for the comparison to complete.
**Prevention:** Always use `crypto.timingSafeEqual` with `Buffer.from` inputs of the same length when comparing security-sensitive values like webhook signatures or HMACs.
