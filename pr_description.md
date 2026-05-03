🚨 Severity: HIGH
💡 Vulnerability: Multiple instances of un-sanitized user-controlled HTML were being passed directly into React's dangerouslySetInnerHTML in the rich text editor and viewer pages. This allows for Cross-Site Scripting (XSS).
🎯 Impact: Attackers could inject arbitrary JavaScript to steal session tokens, perform actions on behalf of the user, or deface the application by providing a malicious shared document or deck title/body.
🔧 Fix: Installed isomorphic-dompurify and dompurify. Updated call sites to properly wrap dynamic HTML payloads with DOMPurify.sanitize().
✅ Verification: Ran pnpm run typecheck in the web workspace and verified the test suite still passes successfully.
