## YYYY-MM-DD - [XSS vulnerability in dangerouslySetInnerHTML]
**Vulnerability:** XSS vulnerability in dangerouslySetInnerHTML usage without proper sanitization.
**Learning:** Raw user input is passed directly to `dangerouslySetInnerHTML` in multiple components across the codebase.
**Prevention:** Always sanitize user input using a library like `isomorphic-dompurify` before rendering it with `dangerouslySetInnerHTML`.
