## YYYY-MM-DD - [Prevent XSS with DOMPurify]
**Vulnerability:** Found un-sanitized variables passed to `dangerouslySetInnerHTML`.
**Learning:** Always sanitize user input when injecting raw HTML into React using `dangerouslySetInnerHTML`. `isomorphic-dompurify` provides a reliable way to sanitize HTML on both server and client.
**Prevention:** Enforce `DOMPurify.sanitize()` before passing any untrusted data to `dangerouslySetInnerHTML`.
