## 2024-03-20 - Prevent XSS with isomorphic-dompurify
**Vulnerability:** XSS vulnerability through unsanitized user inputs to `dangerouslySetInnerHTML`.
**Learning:** React dangerouslySetInnerHTML bypasses normal encoding mechanisms. Unsanitized strings injected to `dangerouslySetInnerHTML` expose the site to arbitrary JavaScript execution by attackers.
**Prevention:** Always use `DOMPurify.sanitize` (specifically `isomorphic-dompurify` to prevent SSR issues) when setting `dangerouslySetInnerHTML` with user input.
