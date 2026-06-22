## YYYY-MM-DD - [Timing Attack Vulnerability in Signature Verification]
**Vulnerability:** String comparison (`===`) was used to verify HMAC signatures for Razorpay webhooks and TOTP verification.
**Learning:** String comparison fails at the first mismatched character, allowing timing attacks to determine the correct signature character by character. When using `timingSafeEqual`, an unhandled TypeError could occur if the buffers have different lengths, introducing a DoS vector.
**Prevention:** Always use `timingSafeEqual` with `Buffer` objects and strictly verify that both buffers have the exact same length (`expected.length === actual.length`) before calling the function.
