## 2024-05-04 - Chatbot Accessibility Fixes
**Learning:** The ATMA chatbot toggle was missing `aria-expanded` and programmatic focus management.
**Action:** Adding `aria-expanded` and managing focus via a `useEffect` when widgets open improves keyboard accessibility.
