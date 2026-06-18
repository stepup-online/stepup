## YYYY-MM-DD - [XSS via dangerouslySetInnerHTML]
**Vulnerability:** Unsanitized user content rendered via dangerouslySetInnerHTML in Next.js web application (e.g. rich text editors and slide bodies).
**Learning:** Next.js uses dangerouslySetInnerHTML to bypass React's standard escaping, making it easy to inadvertently allow persistent XSS if the data (like user-edited text) originates from the backend unsanitized.
**Prevention:** Always wrap content passed to dangerouslySetInnerHTML with DOMPurify.sanitize (using isomorphic-dompurify for SSR compatibility).