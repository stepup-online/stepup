
## 2024-05-24 - Cross-Site Scripting (XSS) via dangerouslySetInnerHTML
**Vulnerability:** Found multiple instances of `dangerouslySetInnerHTML` in the Next.js frontend (e.g., `RichTextEditor`, `WorkspaceShowPage`, and `PublicWriterDocumentPage`) that rendered unsanitized user-generated content directly into the DOM.
**Learning:** Developers frequently assume data from their own APIs is implicitly safe or forget to sanitize outputs when implementing rich text editors.
**Prevention:** Always wrap variables passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()`. In SSR environments like Next.js, prefer `isomorphic-dompurify` to prevent window-related crashes.
