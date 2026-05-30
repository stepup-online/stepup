## 2026-05-30 - XSS via dangerouslySetInnerHTML
**Vulnerability:** Unsanitized user input passed directly to dangerouslySetInnerHTML.
**Learning:** React's dangerouslySetInnerHTML bypasses normal XSS protections. Passing raw user input to it creates an XSS vulnerability.
**Prevention:** Always sanitize input passed to dangerouslySetInnerHTML using a library like isomorphic-dompurify, especially in SSR environments like Next.js.
