## 2025-02-20 - Fix XSS vulnerability in dangerouslySetInnerHTML usage
**Vulnerability:** Unsanitized user input (`initialValue`) was being injected directly into the DOM via `dangerouslySetInnerHTML` in the `RichTextEditor` component, leading to a Cross-Site Scripting (XSS) vulnerability.
**Learning:** React's `dangerouslySetInnerHTML` is explicitly named to warn developers, but is often used without proper sanitization. In a Next.js environment, using standard `dompurify` can cause SSR errors.
**Prevention:** Always use `isomorphic-dompurify` to sanitize user input before passing it to `dangerouslySetInnerHTML` to prevent XSS vulnerabilities without breaking Server-Side Rendering (SSR).
