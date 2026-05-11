## 2025-05-11 - Fixed XSS Vulnerabilities in `dangerouslySetInnerHTML`
**Vulnerability:** Found unsanitized strings being directly injected using `dangerouslySetInnerHTML`.
**Learning:** Next.js Server-Side Rendering (SSR) requires isomorphic implementations of DOM parsing, regular DOMPurify fails during build since `window` doesn't exist. Thus, we should use `isomorphic-dompurify`.
**Prevention:** In React applications, ALWAYS ensure values passed into `dangerouslySetInnerHTML` are wrapped with `DOMPurify.sanitize` and ensure using `isomorphic-dompurify` to avoid SSR crashes.