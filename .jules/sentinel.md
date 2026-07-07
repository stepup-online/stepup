## YYYY-MM-DD - [Sanitize dangerouslySetInnerHTML in Web Components]
**Vulnerability:** XSS vulnerability identified in `dangerouslySetInnerHTML` across multiple web components due to unsanitized raw content.
**Learning:** Rendering user-generated or shared data via raw inner HTML injection without sanitization introduces XSS risks in Next.js/React.
**Prevention:** Use `isomorphic-dompurify` with `DOMPurify.sanitize()` before injecting dynamic HTML strings in `dangerouslySetInnerHTML` in both client and SSR contexts.
