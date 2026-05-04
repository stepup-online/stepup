
## 2025-03-08 - Fix XSS Vulnerability in React `dangerouslySetInnerHTML`
**Vulnerability:** Found unsanitized usage of `dangerouslySetInnerHTML` in multiple React components (`apps/web/app/workspace/show/page.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, `apps/web/components/rich-text-editor.tsx`), which could lead to Cross-Site Scripting (XSS).
**Learning:** `dangerouslySetInnerHTML` was used to render rich text but the input was not sanitized, exposing the app to XSS via user-supplied content. For Next.js/SSR contexts, `isomorphic-dompurify` must be used instead of standard `dompurify` to prevent hydration mismatches and SSR crashes.
**Prevention:** Always wrap content passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` using `isomorphic-dompurify` in Next.js applications.
