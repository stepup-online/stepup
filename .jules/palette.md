## 2024-06-06 - Rich Text Editor Accessibility
**Learning:** Custom `contentEditable` surfaces require explicit ARIA roles to be understood by screen readers as text inputs, while their associated control buttons need a `toolbar` grouping.
**Action:** Always apply `role="textbox"` and `aria-multiline="true"` to `contentEditable` divs, and wrap their formatting buttons in a `role="toolbar"` container.
