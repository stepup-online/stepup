## 2024-05-18 - Prevent XSS with isomorphic-dompurify
**Vulnerability:** XSS via dangerouslySetInnerHTML
**Learning:** Found use of dangerouslySetInnerHTML in Next.js React components without input sanitization, potentially allowing malicious scripts to execute.
**Prevention:** Always use isomorphic-dompurify to sanitize HTML string when using dangerouslySetInnerHTML, especially with user input or data fetched from external sources in SSR/Next.js environment.
