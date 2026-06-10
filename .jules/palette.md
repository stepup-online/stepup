## 2024-06-10 - Added accessibility to contentEditable surface
**Learning:** Custom `contentEditable` surfaces (such as rich text editors) require explicit ARIA attributes to be accessible.
**Action:** Apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a container with `role="toolbar"`.
