## 2025-05-11 - Prevent XSS in Next.js applications
**Vulnerability:** Found multiple usages of `dangerouslySetInnerHTML` taking potentially unsanitized inputs (`document.contentText`, `activeSlide.body`, `initialValue`).
**Learning:** React's `dangerouslySetInnerHTML` is explicitly dangerous because it circumvents React's XSS protections. If user input is passed into it directly, malicious scripts can be executed (XSS).
**Prevention:** Use `isomorphic-dompurify` and wrap values passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` to ensure server-side rendering compatibility and safe HTML injection.
