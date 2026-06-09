## 2024-06-09 - XSS Vulnerability in Public Writer Document Page
**Vulnerability:** Raw, unsanitized text content (`document.contentText`) was directly injected into the DOM using React's `dangerouslySetInnerHTML` in `apps/web/app/writer/[shareToken]/page.tsx`.
**Learning:** This existed because the content was assumed to be safe, likely originating from a rich text editor. However, without server-side validation or client-side sanitization on rendering, any malicious script embedded in the rich text would execute when a user viewed the public link.
**Prevention:** Always sanitize dynamically generated HTML before injecting it via `dangerouslySetInnerHTML`. Use `isomorphic-dompurify` in Next.js/SSR environments to prevent Cross-Site Scripting (XSS) attacks while avoiding hydration errors.
