## 2025-02-28 - XSS in Next.js SSR via dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerabilities found in the frontend Next.js app due to rendering unsanitized HTML (like user-created slide content) using `dangerouslySetInnerHTML`.
**Learning:** `dangerouslySetInnerHTML` is extremely risky. Standard DOMPurify can crash SSR because `window` or `DOM` are undefined on the server.
**Prevention:** Use `isomorphic-dompurify` instead of `dompurify` for safe HTML sanitization in Next.js apps, as it seamlessly bridges server (jsdom) and client DOM environments without breaking hydration or SSR.
