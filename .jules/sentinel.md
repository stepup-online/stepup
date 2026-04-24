## 2024-04-24 - [MEDIUM] Fix weak random number generation
**Vulnerability:** Weak, non-cryptographically secure random string generation using `Math.random().toString(36)` scattered throughout the codebase (e.g. for ID generation, API key previews, URL slugs).
**Learning:** `Math.random()` generates deterministic, easily guessable values which can lead to unpredictable behaviors or token/ID collisions, posing a medium-severity security risk when generating identifiers or secrets.
**Prevention:** Always use Node's built-in `crypto.randomBytes(n).toString('hex')` (or `crypto.randomUUID()`) when generating random strings, slugs, or keys to ensure cryptographic security.
