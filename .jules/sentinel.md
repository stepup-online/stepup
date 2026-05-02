## 2025-02-18 - XSS in dangerouslySetInnerHTML
**Vulnerability:** React components used `dangerouslySetInnerHTML` directly with unsanitized content (e.g. from document content and slides).
**Learning:** Found that `isomorphic-dompurify` needs to be used to safely render rich text and dynamic HTML content in Next.js apps to prevent Cross-Site Scripting (XSS).
**Prevention:** Always wrap variables passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` using `isomorphic-dompurify`.
