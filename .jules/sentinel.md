## 2024-05-09 - Cross-Site Scripting (XSS) Prevention in React

**Vulnerability:** The application was directly rendering unsanitized user content (from the API and Rich Text Editor) into the DOM using `dangerouslySetInnerHTML`. This creates a severe Cross-Site Scripting (XSS) vulnerability.
**Learning:** Next.js applications require careful handling of raw HTML string rendering. Passing user-controlled content directly to `dangerouslySetInnerHTML` bypasses React's built-in XSS protections. Standard `dompurify` can cause Server-Side Rendering (SSR) crashes.
**Prevention:** Always use `isomorphic-dompurify` to sanitize user-controlled HTML strings before passing them to `dangerouslySetInnerHTML`. Wrap the content using `DOMPurify.sanitize(content)`.
