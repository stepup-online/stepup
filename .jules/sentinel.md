## 2025-04-29 - Cross-Site Scripting (XSS) via dangerouslySetInnerHTML
**Vulnerability:** Found unsanitized usage of `dangerouslySetInnerHTML` in multiple React components (`rich-text-editor.tsx`, `writer/[shareToken]/page.tsx`, `workspace/show/page.tsx`).
**Learning:** `dangerouslySetInnerHTML` renders untrusted HTML directly into the DOM. In SSR environments like Next.js, standard `dompurify` can crash, so `isomorphic-dompurify` must be used.
**Prevention:** Always sanitize untrusted HTML using `DOMPurify.sanitize()` from `isomorphic-dompurify` before passing it to `dangerouslySetInnerHTML`.
