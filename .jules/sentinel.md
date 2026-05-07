## 2023-11-20 - Unsanitized input in UI
**Vulnerability:** XSS (Cross Site Scripting) via dangerouslySetInnerHTML without sanitization in `apps/web/app/workspace/show/page.tsx` and `apps/web/app/writer/[shareToken]/page.tsx` and `apps/web/components/rich-text-editor.tsx`.
**Learning:** `dangerouslySetInnerHTML` passes unfiltered HTML string straight to the DOM. If that HTML includes unescaped user-controlled values (e.g. from an API), XSS attacks are possible.
**Prevention:** Use a library like `isomorphic-dompurify` to sanitize HTML content before passing it to `dangerouslySetInnerHTML`.
