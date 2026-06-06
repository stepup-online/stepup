## 2026-06-06 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces need explicit ARIA roles to be interpreted correctly by screen readers, unlike standard textarea inputs.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to contentEditable elements, and wrap formatting controls in a parent container with `role="toolbar"`.
