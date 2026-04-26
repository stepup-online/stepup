## 2026-04-26 - Prevent XSS in HTML string rendering
**Vulnerability:** XSS vulnerability through usage of `dangerouslySetInnerHTML` without input sanitization.
**Learning:** NextJS 15 React uses `dangerouslySetInnerHTML` to render user-generated content from DB. Using basic `dompurify` will cause an error on SSR `window is not defined`, making `isomorphic-dompurify` a must for SSR React.
**Prevention:** Make sure `dangerouslySetInnerHTML` has sanitized data using `isomorphic-dompurify` before rendering.
