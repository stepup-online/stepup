## 2024-03-20 - XSS in dangerouslySetInnerHTML
**Vulnerability:** Found `dangerouslySetInnerHTML` directly rendering database content without sanitization in `WorkspaceShowPage`, `PublicWriterDocumentPage`, and `RichTextEditor`.
**Learning:** Standard `dompurify` crashes Next.js SSR apps with "window is not defined". Must use `isomorphic-dompurify`.
**Prevention:** Always wrap `dangerouslySetInnerHTML` input with `DOMPurify.sanitize()` using the isomorphic variant.
