## 2024-05-24 - Unsanitized HTML rendering causing XSS
**Vulnerability:** The codebase was directly rendering rich-text user input into the DOM using `dangerouslySetInnerHTML` without proper sanitization, leading to a High Severity XSS vulnerability.
**Learning:** In Next.js SSR apps, mitigating XSS via `dangerouslySetInnerHTML` should be done securely using `isomorphic-dompurify`. Standard `dompurify` may crash during SSR since it relies on window/DOM.
**Prevention:** Always wrap variables passed into `dangerouslySetInnerHTML` with `DOMPurify.sanitize()` from the `isomorphic-dompurify` package.
