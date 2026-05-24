## 2026-05-24 - Replace insecure Math.random()
**Vulnerability:** Insecure usage of Math.random() for ID generation across various modules.
**Learning:** Math.random() is predictable and unsuitable for security or generating unique identifiers, increasing collision and prediction risks.
**Prevention:** Use crypto.randomBytes() or crypto.randomUUID() for cryptographically secure random values.
