## 2024-05-28 - [XSS Vulnerability via dangerouslySetInnerHTML]
**Vulnerability:** Found `dangerouslySetInnerHTML` being used with unsanitized inputs (`initialValue`, `document.contentText`, `activeSlide.body`) in Next.js React components.
**Learning:** Using `dangerouslySetInnerHTML` directly with unsanitized user-generated content allows stored Cross-Site Scripting (XSS).
**Prevention:** Always sanitize any untrusted HTML using a library like `DOMPurify` (or `isomorphic-dompurify` for SSR compatibility) before injecting it into the DOM.
