## 2024-06-01 - Next.js 15 Async Params
**Learning:** In Next.js 15, dynamic route parameters (e.g., `params`, `searchParams`) must be accessed asynchronously using `await` because they are provided as a `Promise`. Accessing them synchronously will cause build errors and runtime failures.
**Action:** When scaffolding dynamic Next.js routes (e.g., `[slug]/page.tsx`) or `generateMetadata` functions, ensure the `params` prop is typed as a Promise (e.g., `Promise<{ slug: string }>`) and always `await params` before destructuring.
