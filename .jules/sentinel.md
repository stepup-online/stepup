## 2025-05-02 - Fix Cross-Site Scripting (XSS) in HTML rendering
**Vulnerability:** Unsanitized user input passed to `dangerouslySetInnerHTML` in multiple components (`RichTextEditor`, `PublicWriterDocumentPage`, `WorkspaceShowPage`).
**Learning:** Using `dangerouslySetInnerHTML` without a sanitizer like `DOMPurify` opens up the application to XSS vulnerabilities where malicious scripts could be executed.
**Prevention:** Always use a library like `isomorphic-dompurify` to sanitize user inputs before rendering them with `dangerouslySetInnerHTML`.
