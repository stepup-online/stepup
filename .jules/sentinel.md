## 2024-05-06 - XSS Vulnerabilities in dangerouslySetInnerHTML
**Vulnerability:** Found multiple usages of `dangerouslySetInnerHTML` in `apps/web` (in `apps/web/app/workspace/show/page.tsx`, `apps/web/app/writer/[shareToken]/page.tsx`, and `apps/web/components/rich-text-editor.tsx`) rendering un-sanitized user input.
**Learning:** React applications using `dangerouslySetInnerHTML` without proper sanitization are highly susceptible to Cross-Site Scripting (XSS) attacks, particularly when rendering user-generated content from a database or shared link.
**Prevention:** Always use `isomorphic-dompurify` and wrap values passed to `dangerouslySetInnerHTML` with `DOMPurify.sanitize()`.
