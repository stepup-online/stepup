## 2024-05-03 - Cross-Site Scripting (XSS) Vulnerability in Web App

**Vulnerability:** Found multiple instances of un-sanitized user-controlled HTML being rendered using `dangerouslySetInnerHTML` in the React frontend (`apps/web/components/rich-text-editor.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, and `apps/web/app/workspace/show/page.tsx`).
**Learning:** This vulnerability existed because the developer directly mapped HTML content fetched from the server and/or user inputs to React components without utilizing a sanitization mechanism, trusting that the input or stored data was safe.
**Prevention:** Always use a proper DOM sanitization library, such as `isomorphic-dompurify`, and wrap HTML values with `DOMPurify.sanitize()` prior to injecting them via `dangerouslySetInnerHTML`.
