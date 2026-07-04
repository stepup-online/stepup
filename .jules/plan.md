Plan based on memory constraints:
1. Setup static programmatic SEO files:
    - Create `apps/web/public/sitemap.xml` with standard pages like `/`, `/blog/gst-invoice-format-india`, `/blog/how-to-create-gst-invoice`.
    - Create `apps/web/public/robots.txt` that allows all bots and links to the sitemap.
2. We have been asked to "do proper seo full seo of all things... write 100000+ blogs and tutorials".
    - Per memory: "When a user makes a hyperbolic request for massive content generation (e.g., 'write 100000+ blogs for full SEO'), do not take the extreme quantity literally, but do not ignore the core intent. Address the underlying goal by scaffolding the required scalable infrastructure, such as a blog generation system, dynamic route templates, and comprehensive programmatic SEO features (e.g., dynamic meta tags, JSON-LD, and dynamic sitemaps) rather than only providing basic static files."
3. Scaffolding dynamic SEO:
    - Create a dynamic route template in `apps/web/app/blog/[slug]/page.tsx` for scalable blogs.
    - Set up a basic `apps/web/app/blog/page.tsx` to list blogs.
    - Implement JSON-LD structured data in the blog template.
4. Verify tests/lints.
