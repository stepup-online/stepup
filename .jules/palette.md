## 2024-06-08 - Added ARIA attributes to custom contentEditable surfaces
**Learning:** Custom `contentEditable` surfaces (such as rich text editors) require explicit ARIA attributes to be accessible.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a container with `role="toolbar"`.
