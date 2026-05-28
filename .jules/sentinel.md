## 2025-05-15 - Unsanitized dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability through unsanitized use of `dangerouslySetInnerHTML` in multiple React components (writer, presentation workspace, rich text editor).
**Learning:** Even internal content from a database requires sanitization before rendering to avoid persistent XSS attacks via compromised shared documents or components.
**Prevention:** Always use `DOMPurify` (or `isomorphic-dompurify` for Next.js) when rendering raw HTML in React.
