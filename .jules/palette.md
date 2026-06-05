## 2026-06-05 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces require specific ARIA attributes (`role="textbox"`, `aria-multiline="true"`, `aria-label`) and toolbar roles for full accessibility.
**Action:** Always apply `role="textbox"` and related attributes to `contentEditable` elements, and wrap formatting controls in a `role="toolbar"`.
