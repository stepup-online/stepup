## YYYY-MM-DD - [Timing Attack in Webhook Signature Verification]
**Vulnerability:** HMAC signatures for Razorpay webhooks were compared using the standard string equality operator (`===`), which is vulnerable to timing attacks. This could potentially allow an attacker to forge valid signatures by observing the time taken to reject invalid ones.
**Learning:** Node.js standard equality operators return immediately upon encountering the first mismatched character, causing the execution time to depend on the number of matching characters.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` with `Buffer` objects, and verify that both buffers have the exact same length before calling the function to avoid `TypeError` Denial-of-Service vulnerabilities.
