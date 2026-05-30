## 2024-05-30 - Improving accessibility of contentEditable surfaces
**Learning:** Custom `contentEditable` surfaces (like rich text editors) require specific ARIA attributes to be properly accessible to screen readers, as they do not natively convey their editable nature like a standard `<textarea>` or `<input>`.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element. Additionally, wrap any associated formatting controls in a parent container with `role="toolbar"` and an `aria-label` to clearly group the tools.
