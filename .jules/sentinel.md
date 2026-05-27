## 2024-05-31 - Fix timing attacks in HMAC validations
**Vulnerability:** Timing attacks on HMAC validations.
**Learning:** Checking string equility on signatures can expose timing attack vulnerabilities.
**Prevention:** Use crypto.timingSafeEqual or secureCompare.
