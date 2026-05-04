## 2026-05-04 - [Preventing XSS in Next.js dynamically rendered HTML]
**Vulnerability:** XSS vulnerability was identified in dynamically rendered HTML content through dangerouslySetInnerHTML.
**Learning:** isomorphic-dompurify works well for both server-side and client-side rendering without hydrating mismatches in Next.js applications, but requires installing the base `dompurify` package as a dev dependency for type definitions rather than `@types/dompurify` which is a deprecated stub.
**Prevention:** Always wrap dynamically rendered user inputs in Next.js using dangerouslySetInnerHTML with DOMPurify.sanitize(). Also ensure to provide code comments explaining the security mitigation.
