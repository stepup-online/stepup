## YYYY-MM-DD - [Prevented XSS via dangerouslySetInnerHTML]
**Vulnerability:** Unsanitized user inputs were passed into `dangerouslySetInnerHTML` in Next.js React components.
**Learning:** Using `isomorphic-dompurify` prevents XSS vulnerabilities and works in Next.js SSR environments without "window is not defined" errors.
**Prevention:** Always sanitize any user-generated content or markdown rendered as HTML using `isomorphic-dompurify` before passing it to `dangerouslySetInnerHTML`.
