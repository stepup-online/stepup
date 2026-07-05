## 2025-07-05 - Fix XSS Vulnerabilities in React Components
**Vulnerability:** XSS vulnerabilities found in React components using dangerouslySetInnerHTML without sanitization.
**Learning:** `dangerouslySetInnerHTML` allows XSS if the data rendered is user-supplied and not sanitized.
**Prevention:** Always sanitize data passed to `dangerouslySetInnerHTML` using `isomorphic-dompurify`.
