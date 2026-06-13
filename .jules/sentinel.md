## 2025-03-05 - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** Found `dangerouslySetInnerHTML` being used directly with un-sanitized user content in `rich-text-editor.tsx`, `writer/[shareToken]/page.tsx`, and `workspace/show/page.tsx`. This could lead to Cross-Site Scripting (XSS).
**Learning:** Using `dangerouslySetInnerHTML` directly without sanitizing opens up paths for XSS. React does not sanitize input provided to this prop.
**Prevention:** Always use a sanitization library like `isomorphic-dompurify` to clean the HTML input before rendering it with `dangerouslySetInnerHTML`.
