## 2024-05-24 - Initial Setup
**Vulnerability:** None
**Learning:** Journal setup
**Prevention:** N/A
## 2024-06-05 - Fix Cross-Site Scripting (XSS) vulnerabilities
**Vulnerability:** Raw HTML content injected without sanitization in dangerouslySetInnerHTML
**Learning:** Using isomorphic-dompurify avoids breaking Server-Side Rendering (SSR) while preventing XSS.
**Prevention:** Always sanitize any user-provided or rich text content using DOMPurify before rendering with dangerouslySetInnerHTML.
