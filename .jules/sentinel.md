## 2026-05-14 - Prevent XSS in dynamically rendered content
**Vulnerability:** Found unsanitized usage of `dangerouslySetInnerHTML` across multiple files (`rich-text-editor.tsx`, `writer/[shareToken]/page.tsx`, `workspace/show/page.tsx`).
**Learning:** The application renders user-supplied HTML content but failed to sanitize it, making it vulnerable to Stored XSS.
**Prevention:** Always use a sanitization library like `isomorphic-dompurify` (which also prevents SSR crashes in Next.js) when rendering HTML using `dangerouslySetInnerHTML`.
