## 2024-05-14 - Add aria-expanded to SiteChatbot toggle
**Learning:** Disclosure widgets (like chat panels) require `aria-expanded` and `aria-controls` on the toggle button to communicate state to screen readers.
**Action:** Always add `aria-expanded` and `aria-controls` to toggle buttons that open/close a panel, and ensure the target panel has a matching `id`.
