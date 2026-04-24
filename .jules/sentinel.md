## 2026-04-24 - XSS Prevention via DOMPurify
**Vulnerability:** XSS vulnerability through `dangerouslySetInnerHTML` due to unsanitized HTML input.
**Learning:** React applications that render arbitrary HTML strings (like rich text editors or user-generated slides) are vulnerable to XSS if not explicitly sanitized, especially when server-side rendering is involved.
**Prevention:** Always use `isomorphic-dompurify` (or similar) to wrap variables injected into `dangerouslySetInnerHTML`. Never trust raw user HTML input.
