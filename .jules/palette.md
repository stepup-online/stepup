## 2024-05-24 - Add ARIA live regions for form status messages
**Learning:** React state changes for form messages (errors/success) aren't announced by screen readers by default.
**Action:** Use `aria-live="polite"` on message containers to ensure screen readers announce dynamic status updates.
