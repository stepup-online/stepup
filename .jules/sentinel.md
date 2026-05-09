## 2025-02-28 - Next.js XSS via dangerouslySetInnerHTML
**Vulnerability:** Unsanitized user input passed directly to `dangerouslySetInnerHTML` in `rich-text-editor.tsx`, `writer/[shareToken]/page.tsx`, and `workspace/show/page.tsx`.
**Learning:** Next.js Server-Side Rendering (SSR) crashes if the standard `dompurify` package is used due to lack of DOM environment on the server.
**Prevention:** Always use `isomorphic-dompurify` and wrap values passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` to prevent XSS and avoid SSR crashes.