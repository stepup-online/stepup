## 2024-03-24 - Unsafe HTML rendering via dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability through unsanitized user content in `dangerouslySetInnerHTML`.
**Learning:** The application uses `dangerouslySetInnerHTML` in multiple places to render user-provided text/HTML, which exposes the site to XSS if not explicitly sanitized. Standard `dompurify` breaks Next.js SSR, so `isomorphic-dompurify` must be used instead.
**Prevention:** Always sanitize input before rendering with `dangerouslySetInnerHTML` using `DOMPurify.sanitize()` from `isomorphic-dompurify`.
