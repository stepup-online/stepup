## 2025-03-09 - Fix XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** User-controlled content rendered unsanitized in Next.js applications using `dangerouslySetInnerHTML` led to a Cross-Site Scripting (XSS) vulnerability.
**Learning:** Next.js uses SSR and raw unescaped values can execute arbitrary code if placed directly in React without sanitization. Standard DOMPurify can crash SSR context.
**Prevention:** Always use `isomorphic-dompurify` on server-rendered React applications to sanitize raw HTML before passing it to `dangerouslySetInnerHTML` using `DOMPurify.sanitize()`.