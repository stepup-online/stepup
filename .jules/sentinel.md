## YYYY-MM-DD - [Preventing Timing Attacks in Secret Comparisons]
**Vulnerability:** Timing attacks due to non-constant-time comparison of secrets (passwords, TOTP codes) using standard equality operators (`===` or `!==`).
**Learning:** Node.js standard string comparison operators short-circuit, which leaks timing information about the length of the matching prefix. Attackers can use this to guess secrets character by character. Furthermore, using `crypto.timingSafeEqual` requires buffers of the exact same length, otherwise Node throws a TypeError leading to a Denial of Service.
**Prevention:** Always use `crypto.timingSafeEqual` with `Buffer` objects for comparing cryptographic secrets. Always check `inputBuffer.length === expectedBuffer.length` *before* calling `timingSafeEqual`.
