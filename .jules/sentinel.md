## 2024-XX-XX - Fix XSS in dangerouslySetInnerHTML
**Vulnerability:** Found unsanitized usage of dangerouslySetInnerHTML in `apps/web/app/writer/[shareToken]/page.tsx`, `apps/web/app/workspace/show/page.tsx`, and `apps/web/components/rich-text-editor.tsx`.
**Learning:** React's dangerouslySetInnerHTML opens the door to Cross-Site Scripting (XSS) if the data comes from an untrusted source or isn't properly sanitized. We must sanitize any HTML content coming from the backend or users before rendering it.
**Prevention:** Always use `isomorphic-dompurify` wrapped with `DOMPurify.sanitize()` around values passed to `dangerouslySetInnerHTML`.
