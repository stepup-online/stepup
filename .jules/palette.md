## 2025-03-09 - Improved Rich Text Editor Toolbar Accessibility
**Learning:** In custom rich text editors with `contentEditable` areas, standard container elements like `div` lack necessary accessibility context for screen readers without proper ARIA roles.
**Action:** When building or modifying custom text editors, always add `role="textbox"` and `aria-multiline="true"` to the `contentEditable` area, and give the formatting toolbar a `role="toolbar"` to group actions clearly.
