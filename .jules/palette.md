## YYYY-MM-DD - Accessibility for Toolbar Buttons
**Learning:** Abbreviated button labels (like "B" for Bold or "I" for Italic) in toolbars are not inherently accessible or clear without context. Adding `title` and `aria-label` attributes improves both mouse interactions (tooltips) and screen reader support without changing the visual design. ContentEditable elements also require an accessible name like `aria-label`.
**Action:** Always include `title` and `aria-label` on toolbar buttons and ensure `contentEditable` regions have accessible names.
