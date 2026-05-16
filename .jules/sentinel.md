## 2024-05-16 - Replace Math.random() with crypto.randomBytes()
**Vulnerability:** Weak PRNG used for generating IDs and tokens via `Math.random()`.
**Learning:** Legacy codebase used insecure built-in Math.random() function for ID and token generation which could lead to collisions or predictability in sensitive contexts.
**Prevention:** Always use `crypto.randomBytes` or `crypto.randomUUID` for any security-sensitive identifier or token generation. Ensure explicit length via `.toString('hex')`.
