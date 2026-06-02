## 2025-06-02 - Fix Timing Attack Vulnerabilities in Webhooks and TOTP
**Vulnerability:** Insecure string comparison (`===`) used for verifying cryptographic signatures (Razorpay webhooks) and Vault TOTP codes.
**Learning:** Using standard string equality operators on sensitive cryptographic material (like HMACs or TOTPs) exposes the system to timing attacks, as the comparison short-circuits at the first differing character, revealing information about the expected value byte-by-byte.
**Prevention:** Always convert values to Buffers of identical length first, then use `crypto.timingSafeEqual()` for constant-time comparison when verifying signatures, codes, or tokens.
