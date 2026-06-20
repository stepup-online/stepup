## YYYY-MM-DD - [Preventing XSS in dangerouslySetInnerHTML]
**Vulnerability:** Detected use of `dangerouslySetInnerHTML` with raw user input across multiple components (`rich-text-editor.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, `apps/web/app/workspace/show/page.tsx`). This allows Cross-Site Scripting (XSS) if user input is not sanitized before rendering.
**Learning:** `dangerouslySetInnerHTML` should never be used to render raw string inputs directly as HTML without server or client-side sanitization, specifically when using Next.js.
**Prevention:** Always use a well-known library like `isomorphic-dompurify` (which works on both client and server) to sanitize HTML strings before passing them to `dangerouslySetInnerHTML`.
