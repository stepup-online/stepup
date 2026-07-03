## 2024-05-24 - Dynamic Metadata in Next.js 15
**Learning:** `params` and `searchParams` in page components and `generateMetadata` functions are asynchronous in Next.js 15. Attempting to use them synchronously causes type and runtime errors.
**Action:** Always wrap `params` in `Promise<{}>` and `await` it before using its properties.

## 2024-05-24 - Next.js App Router Sitemap Generator
**Learning:** Instead of a static `sitemap.xml` that requires manual updates, `app/sitemap.ts` is the preferred way to programmatically generate sitemaps in Next.js, scaling up seamlessly for programmatic SEO features without generating disk footprint per user route.
**Action:** When implementing scalable programmatic SEO, use `app/sitemap.ts` exporting an asynchronous function returning `MetadataRoute.Sitemap`.
