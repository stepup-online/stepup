## YYYY-MM-DD - [Prevent XSS in dangerouslySetInnerHTML]
**Vulnerability:** XSS vulnerability through unsanitized user inputs rendered using `dangerouslySetInnerHTML`.
**Learning:** React applications must sanitize user input before passing it to `dangerouslySetInnerHTML`. For Next.js environments with SSR, `isomorphic-dompurify` is necessary to prevent "window is not defined" errors during server-side execution.
**Prevention:** Always use `DOMPurify.sanitize()` (via `isomorphic-dompurify`) when rendering unescaped HTML content using `dangerouslySetInnerHTML`, particularly for rich text fields and public documents.
