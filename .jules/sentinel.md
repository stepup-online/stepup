## 2025-02-28 - Secure dynamically injected HTML against XSS

**Vulnerability:** Found `dangerouslySetInnerHTML` and `.innerHTML` usages rendering unsanitized database-supplied data in the Next.js frontend (`apps/web/app/workspace/show/page.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, `apps/web/components/rich-text-editor.tsx`), leading to a High severity XSS vulnerability.
**Learning:** React safely handles standard `{variable}` injection, but `dangerouslySetInnerHTML` blindly injects exact HTML logic, executing any malicious payloads stored upstream (e.g. from compromised users). `dompurify` doesn't work server-side out-of-the-box which breaks standard Next.js compilation.
**Prevention:** Always wrap dynamically user-supplied data assigned to `dangerouslySetInnerHTML` or `.innerHTML` with `DOMPurify.sanitize()`. In SSR environments like Next.js, strictly use `isomorphic-dompurify` rather than standard `dompurify` to prevent the build process from crashing.
