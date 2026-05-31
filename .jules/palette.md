## 2025-05-31 - Make custom contentEditable surfaces accessible
**Learning:** Custom contentEditable surfaces (like rich text editors) are completely opaque to screen readers by default. They need explicit roles and states to behave like standard textareas.
**Action:** Apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a parent container with `role="toolbar"`.
