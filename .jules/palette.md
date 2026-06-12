## 2024-06-12 - Accessibility for custom contentEditable components
**Learning:** Custom `contentEditable` div elements do not inherently announce themselves as text editors to screen readers. They require explicit roles and labels.
**Action:** When creating custom rich text editors with `contentEditable`, always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable surface, and wrap associated formatting controls in a `role="toolbar"`.
