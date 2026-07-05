## 2024-05-18 - Prevent XSS with isomorphic-dompurify
**Vulnerability:** Found `dangerouslySetInnerHTML` being used directly with potentially unsafe strings (`document.contentText`, `initialValue`, `activeSlide.body`) which can lead to Cross-Site Scripting (XSS) attacks.
**Learning:** `dangerouslySetInnerHTML` passes a string directly to the DOM without sanitization, so if malicious user-provided HTML is rendered, any included `<script>` tags or inline event handlers can execute JS in the user's browser.
**Prevention:** Always use a sanitization library like `isomorphic-dompurify` to parse and sanitize dynamic HTML strings before passing them to `dangerouslySetInnerHTML`.
