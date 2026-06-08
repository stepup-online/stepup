## 2026-06-08 - Prevent XSS in Next.js Server-Side Rendered Components
**Vulnerability:** User-generated rich text (`document.contentText`) was rendered directly into the DOM using `dangerouslySetInnerHTML` without sanitization.
**Learning:** In Next.js, even "use client" components can be pre-rendered on the server (SSR). Using the standard `dompurify` package can cause "window is not defined" errors during SSR.
**Prevention:** Always sanitize untrusted input passed to `dangerouslySetInnerHTML`. In Next.js environments, strictly use `isomorphic-dompurify` (which seamlessly switches between browser DOM and jsdom) to prevent both XSS attacks and SSR hydration failures.
