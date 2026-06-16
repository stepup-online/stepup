## 2025-06-16 - Fix Timing Attack in Signature Verification
**Vulnerability:** Cryptographic signatures and HMACs were compared using standard string equality (`===` and `!==`), which allows attackers to deduce valid signatures via timing differences.
**Learning:** Node.js standard string comparison stops comparing as soon as a mismatch is found, meaning comparisons that match more prefix characters take longer.
**Prevention:** Always use `node:crypto`'s `timingSafeEqual` with Buffers of equal length when verifying signatures, passwords, and tokens.
