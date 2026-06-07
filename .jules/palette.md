## 2025-06-07 - Rich Text Editor Accessibility
**Learning:** Custom `contentEditable` surfaces require explicit ARIA attributes to be accessible. We need `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a container with `role="toolbar"`.
**Action:** Always add `role="toolbar"`, `role="textbox"`, `aria-multiline`, and `aria-label` attributes to custom rich text editors.
