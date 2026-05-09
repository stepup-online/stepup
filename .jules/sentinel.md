## 2025-05-09 - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** Cross-Site Scripting (XSS) vulnerability due to unsanitized user input passed directly to `dangerouslySetInnerHTML` in Next.js components (`apps/web/app/writer/[shareToken]/page.tsx` and `apps/web/app/workspace/show/page.tsx`).
**Learning:** Next.js applications rendering dynamic content via `dangerouslySetInnerHTML` are highly susceptible to XSS if the content (like document text or presentation slide bodies) is not sanitized. Standard `dompurify` can cause SSR crashes.
**Prevention:** Always use `isomorphic-dompurify` and wrap values passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` to prevent XSS and avoid SSR crashes. Install `dompurify` and `@types/dompurify` as dev dependencies.
