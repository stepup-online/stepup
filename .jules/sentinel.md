## 2026-06-01 - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** React components rendered un-sanitized user content via dangerouslySetInnerHTML.
**Learning:** Next.js SSR breaks standard dompurify. Need isomorphic-dompurify for safe SSR rendering.
**Prevention:** Always wrap dangerouslySetInnerHTML assignments with isomorphic-dompurify's DOMPurify.sanitize().
