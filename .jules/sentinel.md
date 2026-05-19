## 2025-03-08 - XSS in dangerouslySetInnerHTML
**Vulnerability:** Unsanitized user inputs and document contents were passed directly into React's `dangerouslySetInnerHTML` across multiple components (`rich-text-editor.tsx`, workspace presentation slides, and shared documents).
**Learning:** These applications used custom rich-text editors and directly rendered HTML from the database without a sanitization layer on either the API or the client render phase, creating persistent XSS vectors.
**Prevention:** Always use `isomorphic-dompurify` in Next.js applications (to avoid SSR crashes when `window` is undefined) to wrap untrusted values passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()`.
