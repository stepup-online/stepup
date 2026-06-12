## 2023-10-27 - Cross-Site Scripting (XSS) in DangerouslySetInnerHTML
**Vulnerability:** Found un-sanitized user input passed directly into React's `dangerouslySetInnerHTML` via the `apps/web/components/rich-text-editor.tsx` and related pages (`apps/web/app/workspace/show/page.tsx` and `apps/web/app/writer/[shareToken]/page.tsx`).
**Learning:** Next.js applications require careful handling of `dangerouslySetInnerHTML`, especially when dealing with server-side rendering (SSR) environments. Using standard `dompurify` directly can lead to SSR hydration errors or server crashes.
**Prevention:** Always wrap variables passed to `dangerouslySetInnerHTML` with a sanitizer. In Next.js environments, prefer `isomorphic-dompurify` over the standard `dompurify` to natively support SSR.
