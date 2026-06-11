## 2025-02-18 - Accessible ContentEditable Surfaces
**Learning:** Custom `contentEditable` surfaces (like rich text editors) are completely opaque to screen readers by default. They require explicit ARIA roles (`textbox`) and properties (`aria-multiline`, `aria-label`) to be functional, and their control containers need `role="toolbar"` to be properly grouped.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and `aria-label` to custom `contentEditable` implementations, and wrap controls in `role="toolbar"`.
