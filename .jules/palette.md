## 2024-06-03 - Accessible ContentEditable Surfaces
**Learning:** Custom contentEditable elements (like rich text editors) are opaque to screen readers by default. They require explicit ARIA roles (`textbox`), `aria-multiline="true"`, and an `aria-label` to be perceivable and usable by assistive technologies. Grouping formatting controls in a `role="toolbar"` further clarifies the component's structure.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom `contentEditable` surfaces, and group associated controls in a `role="toolbar"`.
