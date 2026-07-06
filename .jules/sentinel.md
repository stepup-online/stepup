## YYYY-MM-DD - XSS Vulnerability in React `dangerouslySetInnerHTML`
**Vulnerability:** XSS vulnerability through unsanitized input rendered via `dangerouslySetInnerHTML`.
**Learning:** React elements utilizing `dangerouslySetInnerHTML` require the input string to be explicitly sanitized as they execute raw HTML string to DOM without inherent escaping.
**Prevention:** Ensure dynamic HTML inputs are sanitized utilizing `isomorphic-dompurify` in both server and client render loops prior to being injected to `dangerouslySetInnerHTML`.
