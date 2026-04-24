## 2025-03-08 - [High] Cross-Site Scripting (XSS) in Rich Text & DangerouslySetInnerHTML
**Vulnerability:** Found multiple instances in `apps/web` where user-controlled content (`document.contentText`, `activeSlide.body`, `initialValue`) was passed directly to `dangerouslySetInnerHTML` without sanitization.
**Learning:** Next.js Server-Side Rendering (SSR) crashes if standard `dompurify` is used without a proper DOM environment.
**Prevention:** Use `isomorphic-dompurify` instead to safely sanitize user inputs on both server and client before injecting them via `dangerouslySetInnerHTML`.
