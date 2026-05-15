## 2024-05-18 - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability in dangerouslySetInnerHTML where unsanitized user inputs were being passed.
**Learning:** Always sanitize user input passed to dangerouslySetInnerHTML to prevent XSS vulnerabilities. SSR apps require isomorphic-dompurify.
**Prevention:** Use isomorphic-dompurify when using dangerouslySetInnerHTML.