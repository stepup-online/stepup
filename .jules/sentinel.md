## YYYY-MM-DD - XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability through direct use of `dangerouslySetInnerHTML` with untrusted data (`activeSlide.body`, `document.contentText`, `initialValue`) in React components.
**Learning:** `dangerouslySetInnerHTML` does not sanitize HTML strings on its own and renders whatever is passed into it directly into the DOM.
**Prevention:** Always sanitize dynamic HTML inputs using libraries like DOMPurify or isomorphic-dompurify before passing them to `dangerouslySetInnerHTML`.
