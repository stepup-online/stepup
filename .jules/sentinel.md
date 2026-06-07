## 2025-02-21 - [Fix XSS vulnerability in workspace slides]
**Vulnerability:** User-generated content from workspace slides was directly passed into React's `dangerouslySetInnerHTML` without prior sanitization.
**Learning:** React's `dangerouslySetInnerHTML` is susceptible to XSS if the input is user-controlled. While basic validation exists on API endpoints, direct DOM injection without encoding bypasses those defenses.
**Prevention:** Always use a dedicated HTML sanitization library (like `isomorphic-dompurify`) to sanitize user-generated rich text before passing it to `dangerouslySetInnerHTML`.
