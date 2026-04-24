## 2024-04-24 - Safely mitigating SSR XSS
**Learning:** Next.js uses Server Side Rendering which doesn't have access to the browser's `window` object. Standard `dompurify` relies on the browser's DOM for its sanitization logic and will crash the SSR process.
**Action:** When mitigating XSS via `dangerouslySetInnerHTML` in SSR React environments like Next.js, use `isomorphic-dompurify` instead. It safely delegates to `jsdom` on the server and native DOM on the client.
