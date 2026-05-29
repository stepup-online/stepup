## 2025-05-29 - Cross-Site Scripting (XSS) via dangerouslySetInnerHTML
**Vulnerability:** Found `dangerouslySetInnerHTML` rendering unsanitized data (e.g. `activeSlide.body`, `document.contentText`) directly into the DOM in `RichTextEditor`, the presentation deck view, and the public document view.
**Learning:** React's `dangerouslySetInnerHTML` bypasses standard HTML escaping. Bypassing this when rendering user-submitted rich text content allows an attacker to inject arbitrary scripts.
**Prevention:** Always use a server-safe sanitizer such as `isomorphic-dompurify` when rendering HTML with `dangerouslySetInnerHTML` to prevent XSS attacks.
