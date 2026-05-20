## 2026-05-20 - Insecure Math.random() Usage for ID Generation
**Vulnerability:** Found insecure usage of `Math.random()` to generate unique IDs and tokens across multiple API modules.
**Learning:** Historically, `Math.random()` was used for generating identifiers, which is not cryptographically secure and can lead to predictability.
**Prevention:** Ensure all future development strictly uses cryptographically secure random number generators like `crypto.randomBytes` or `crypto.randomUUID` for generating any identifiers.
