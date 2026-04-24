## 2024-04-24 - Fix XSS in React components via dangerouslySetInnerHTML
**Vulnerability:** User-provided content (like slide body or writer documents) was directly injected into the DOM via `dangerouslySetInnerHTML` without proper sanitization.
**Learning:** This exposes the application to High Severity XSS (Cross-Site Scripting) as users could write malicious script payloads. React's `dangerouslySetInnerHTML` bypasses its built-in HTML escaping.
**Prevention:** Always use a well-tested HTML sanitizer like `DOMPurify` (or `isomorphic-dompurify` for server/client safety) whenever using `dangerouslySetInnerHTML`.
