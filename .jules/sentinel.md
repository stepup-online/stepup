## YYYY-MM-DD - XSS Vulnerability in Rich Text Editor

**Vulnerability:** XSS vulnerability in `apps/web/components/rich-text-editor.tsx`, `apps/web/app/workspace/show/page.tsx`, and `apps/web/app/writer/[shareToken]/page.tsx` via `dangerouslySetInnerHTML` without proper sanitization.
**Learning:** `dangerouslySetInnerHTML` allows arbitrary HTML execution, which can lead to Cross-Site Scripting (XSS) if the input isn't properly sanitized. This codebase handles rich text content from user input and rendered without escaping.
**Prevention:** Always sanitize input passed to `dangerouslySetInnerHTML` using libraries like `isomorphic-dompurify` to scrub out potentially harmful script tags and event handlers.
