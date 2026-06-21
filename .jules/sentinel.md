## YYYY-MM-DD - Cross-Site Scripting (XSS) Vulnerabilities via dangerouslySetInnerHTML
**Vulnerability:** Found multiple instances of un-sanitized user input being rendered using React's `dangerouslySetInnerHTML` prop in `rich-text-editor.tsx`, public document sharing, and slide show rendering.
**Learning:** User-generated content from `contentEditable` inputs or the database was not being sanitized before injection, leading to a high-severity XSS vulnerability.
**Prevention:** Always sanitize dynamically rendered HTML using established libraries like `isomorphic-dompurify` before passing it to `dangerouslySetInnerHTML`, even if the source is presumed safe (e.g., the database).
