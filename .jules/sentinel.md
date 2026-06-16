## YYYY-MM-DD - Fix XSS in dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability with unsanitized HTML in `dangerouslySetInnerHTML`.
**Learning:** Always sanitize user input and rich text content before rendering it to the DOM to prevent Cross-Site Scripting (XSS) attacks. Using `isomorphic-dompurify` ensures it works securely on both the server and client.
**Prevention:** Use `DOMPurify.sanitize` when dynamically injecting HTML via `dangerouslySetInnerHTML`.
