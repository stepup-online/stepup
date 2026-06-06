## 2024-05-18 - Sanitize dangerouslySetInnerHTML with isomorphic-dompurify
**Vulnerability:** XSS vulnerability through unsanitized rich text injected via `dangerouslySetInnerHTML`.
**Learning:** Standard DOMPurify can cause hydration mismatches breaking Next.js SSR when used with `dangerouslySetInnerHTML`.
**Prevention:** Always use `isomorphic-dompurify` (calling `DOMPurify.sanitize()`) when mitigating XSS in Next.js apps.
