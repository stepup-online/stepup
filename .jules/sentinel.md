## 2024-06-07 - Mitigate XSS vulnerabilities in Next.js apps
**Vulnerability:** Found `dangerouslySetInnerHTML` in multiple places such as `apps/web/components/rich-text-editor.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, and `apps/web/app/workspace/show/page.tsx` without sanitization.
**Learning:** Using raw user inputs through `dangerouslySetInnerHTML` is prone to Cross-Site Scripting (XSS) attacks. Next.js does not sanitize HTML, and `dompurify` should not be used as it can cause hydration mismatches, so `isomorphic-dompurify` must be used.
**Prevention:** Always use `isomorphic-dompurify`'s `DOMPurify.sanitize()` when using `dangerouslySetInnerHTML`.
