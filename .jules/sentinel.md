## YYYY-MM-DD - Timing attacks via string comparison in Razorpay Webhooks
**Vulnerability:** Comparing cryptographic signatures (Razorpay webhook HMACs) using `===` or `!==` exposes the application to timing attacks, as the standard string comparison operators return early on the first mismatch.
**Learning:** Node.js `node:crypto` provides `timingSafeEqual` which compares buffers in constant time, mitigating timing attacks.
**Prevention:** Always use `timingSafeEqual` with `Buffer.from()` and guarantee the buffers have identical length (`bufA.length === bufB.length`) before calling the function to avoid DoS (as `timingSafeEqual` throws an error if lengths differ).
