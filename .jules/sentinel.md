## YYYY-MM-DD - [XSS Vulnerability in UI Components via dangerouslySetInnerHTML]
**Vulnerability:** React components (`rich-text-editor.tsx`, `writer/[shareToken]/page.tsx`, `workspace/show/page.tsx`) were using `dangerouslySetInnerHTML` directly with user-provided or database-provided strings without sanitization.
**Learning:** Even though content may come from an internal API, treating it as safe when rendering directly to the DOM exposes the application to severe XSS attacks. The risk multiplies when components like `rich-text-editor` allow direct input injection.
**Prevention:** Always sanitize any dynamic HTML content using libraries like `isomorphic-dompurify` (which works on both client and SSR) before passing it to `dangerouslySetInnerHTML`.
