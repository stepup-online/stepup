## 2025-02-26 - Add accessibility attributes to rich text editor
**Learning:** Custom `contentEditable` surfaces need explicit ARIA roles (`role="textbox"`) and properties (`aria-multiline="true"`) to be correctly identified as textboxes by screen readers, and toolbar containers need `role="toolbar"`.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and `aria-label` to custom editable surfaces, and `role="toolbar"` to associated controls.
