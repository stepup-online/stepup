## 2024-05-15 - Auth MFA Bypass Vulnerability
**Vulnerability:** The `verifyMfaChallenge` method in `auth.service.ts` always returns `true`, allowing any MFA challenge to be bypassed regardless of the code provided.
**Learning:** This is a hardcoded mock value that was probably left behind during initial development.
**Prevention:** Avoid stubbing out security functions with hardcoded returns. Ensure proper validation is implemented or throw "Not Implemented" errors if features are not ready.
