## 2024-03-20 - Fix XSS Vulnerabilities in React Components
**Vulnerability:** XSS (Cross-Site Scripting) via dangerouslySetInnerHTML
**Learning:** `dangerouslySetInnerHTML` was used in `apps/web/app/workspace/show/page.tsx` and `apps/web/app/writer/[shareToken]/page.tsx` to render rich text content from user input (slide bodies and document contents) without any sanitization. This allowed attackers to inject malicious HTML/JS payloads.
**Prevention:** Use `isomorphic-dompurify` in React/Next.js to securely sanitize dynamic HTML before passing it to `dangerouslySetInnerHTML` in both client and SSR contexts.
