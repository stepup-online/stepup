## 2024-03-22 - XSS vulnerability via dangerouslySetInnerHTML
**Vulnerability:** XSS vulnerability via dangerouslySetInnerHTML
**Learning:** When mitigating XSS vulnerabilities via dangerouslySetInnerHTML in SSR React environments like Next.js, use isomorphic-dompurify instead of standard dompurify to prevent SSR crashes, as it safely delegates to jsdom on the server and the native DOM on the client.
**Prevention:** Use isomorphic-dompurify for sanitization before using dangerouslySetInnerHTML.
