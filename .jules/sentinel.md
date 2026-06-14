## 2024-06-14 - Use timingSafeEqual for cryptographic signatures
**Vulnerability:** Timing attack vulnerability in webhook signature verification (Razorpay).
**Learning:** Comparing cryptographic signatures using standard equality operators (`===` or `!==`) allows attackers to guess the correct signature byte by byte based on the time it takes for the comparison to fail.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` with `Buffer` objects, ensuring to check buffer lengths first, for any cryptographic comparisons (HMACs, tokens, passwords).
