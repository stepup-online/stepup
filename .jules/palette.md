## 2025-06-03 - Accessible ContentEditable Surfaces
**Learning:** Custom `contentEditable` surfaces (like rich text editors) are completely opaque to screen readers by default. They lack native accessibility semantics, making it impossible for users relying on assistive technologies to understand their purpose or interact with them correctly.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap any associated formatting controls in a parent container with `role="toolbar"`.
