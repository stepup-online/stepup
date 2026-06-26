## YYYY-MM-DD - [Preventing XSS in React]
**Vulnerability:** User input was rendered directly using `dangerouslySetInnerHTML` without sanitization.
**Learning:** The usage of `dangerouslySetInnerHTML` exposes applications to severe Cross-Site Scripting (XSS) risks unless input is thoroughly sanitized.
**Prevention:** Always use a robust HTML sanitization library like `isomorphic-dompurify` (DOMPurify) before passing external/user-provided content to `dangerouslySetInnerHTML`.
