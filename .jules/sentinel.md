## 2025-03-01 - Fix Cross-Site Scripting (XSS) in Next.js applications
**Vulnerability:** Found multiple instances where user-supplied content was rendered using `dangerouslySetInnerHTML` without proper sanitization. Specifically, in `apps/web/components/rich-text-editor.tsx`, `apps/web/app/writer/[shareToken]/page.tsx` and `apps/web/app/workspace/show/page.tsx`. This created a high risk for Cross-Site Scripting (XSS) attacks.
**Learning:** In Next.js applications, Server-Side Rendering (SSR) requires using `isomorphic-dompurify` instead of the standard `dompurify` library to prevent SSR crashes while safely handling string values.
**Prevention:** Always wrap variables passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` using `isomorphic-dompurify`.
