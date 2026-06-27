## YYYY-MM-DD - [High] Fix XSS Vulnerability in dangerouslySetInnerHTML
**Vulnerability:** Usage of `dangerouslySetInnerHTML` with unsanitized user content (e.g., `document.contentText`, `activeSlide.body`).
**Learning:** The application was vulnerable to Cross-Site Scripting (XSS) because it trusted user-generated HTML content stored in the database.
**Prevention:** Always sanitize any dynamic HTML content before rendering it using `dangerouslySetInnerHTML`. The `isomorphic-dompurify` package is suitable for this in isomorphic environments like Next.js to prevent "window is not defined" SSR errors.
