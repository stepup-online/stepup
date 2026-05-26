## 2025-03-05 - Missing ARIA on contentEditable
**Learning:** Custom `contentEditable` surfaces and toolbars in this application often lack semantic ARIA roles, rendering them opaque to screen readers.
**Action:** When working with rich text components, ensure the editor has `role="textbox"` and `aria-multiline="true"`, and toolbar controls are grouped inside a `role="toolbar"` with distinct `aria-label` or `title` properties.
