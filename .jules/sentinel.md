## YYYY-MM-DD - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** User input rendered directly using dangerouslySetInnerHTML without sanitization.
**Learning:** React's dangerouslySetInnerHTML opens an XSS vector if data is not properly sanitized.
**Prevention:** Always use a sanitization library like isomorphic-dompurify and wrap inputs in DOMPurify.sanitize() before rendering with dangerouslySetInnerHTML.
