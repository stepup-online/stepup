## 2025-04-24 - XSS in dangerouslySetInnerHTML
**Vulnerability:** XSS injection in React via `dangerouslySetInnerHTML`.
**Learning:** Raw use of `dangerouslySetInnerHTML` in modern React apps leaves the UI vulnerable to Cross-Site Scripting (XSS) when untrusted input is passed. Standard `dompurify` doesn't work correctly in SSR.
**Prevention:** Always use `isomorphic-dompurify` to sanitize input safely across both server and client environments.
