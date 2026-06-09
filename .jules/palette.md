## 2024-06-09 - Accessible Content Editable Elements
**Learning:** Custom `contentEditable` surfaces (such as rich text editors) require explicit ARIA attributes to be properly accessible to screen readers. They do not automatically receive textbox semantics.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a container with `role="toolbar"` to ensure proper accessibility.
