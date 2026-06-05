## 2024-06-05 - Fix Cross-Site Scripting (XSS) in dangerouslySetInnerHTML
**Vulnerability:** Found unescaped user inputs rendered via `dangerouslySetInnerHTML` in Next.js views.
**Learning:** When displaying dynamic, user-generated rich text, directly injecting it via `dangerouslySetInnerHTML` introduces XSS vulnerabilities.
**Prevention:** Always use a server-safe sanitizer like `isomorphic-dompurify` (calling `DOMPurify.sanitize()`) before injecting HTML into the DOM, avoiding standard `dompurify` to prevent breaking SSR.
