## 2025-02-28 - XSS in dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerabilities due to unsanitized user inputs passed to dangerouslySetInnerHTML in React components.
**Learning:** Found widespread lack of input sanitization in dangerouslySetInnerHTML React components resulting in XSS risks.
**Prevention:** Always use isomorphic-dompurify and wrap values passed to dangerouslySetInnerHTML with DOMPurify.sanitize() to prevent XSS.