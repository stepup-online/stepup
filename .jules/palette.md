## 2025-03-01 - Improve accessibility of Rich Text Editor
**Learning:** Custom `contentEditable` surfaces (like rich text editors) are completely opaque to screen readers by default. Wrapping formatting controls in a `role="toolbar"` and applying `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element makes them accessible.
**Action:** Always apply appropriate ARIA roles and labels to custom interactive surfaces, especially text editors and toolbars, to ensure they are usable by assistive technologies.
