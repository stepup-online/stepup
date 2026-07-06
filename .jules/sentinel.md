## 2025-02-28 - [Preventing XSS in dangerouslySetInnerHTML]
**Vulnerability:** Unsanitized content rendered using dangerouslySetInnerHTML, risking XSS attacks.
**Learning:** React's dangerouslySetInnerHTML expects safe content. If user input or database content is directly passed to it without sanitization, malicious scripts can be executed.
**Prevention:** Always use a library like isomorphic-dompurify to sanitize dynamic HTML content on both client and SSR contexts before passing it to dangerouslySetInnerHTML.
