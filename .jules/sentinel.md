## YYYY-MM-DD - Fix Timing Attack Vulnerability in TOTP Verification
**Vulnerability:** TOTP code verification used standard string equality (`===`), making it vulnerable to timing attacks.
**Learning:** In-memory string comparison for cryptographic values like TOTP codes should always use constant-time operations. Standard string equality operators can short-circuit, potentially leaking information about the token length or character matches.
**Prevention:** Always use `timingSafeEqual` from `node:crypto` with buffer length checks (`buffer.length === expected.length`) when comparing sensitive secrets, signatures, or tokens.
