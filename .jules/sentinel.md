## 2025-03-20 - Next.js React XSS Mitigation via isomorphic-dompurify
**Vulnerability:** Unsanitized dangerouslySetInnerHTML injection allows XSS attacks.
**Learning:** When sanitizing user content in Next.js apps to prevent XSS, use isomorphic-dompurify to prevent hydration mismatches during Server-Side Rendering (SSR).
**Prevention:** Always wrap user-generated rich text input into dangerouslySetInnerHTML props using DOMPurify.sanitize().
