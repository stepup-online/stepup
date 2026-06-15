## YYYY-MM-DD - Accessible contentEditable surfaces
**Learning:** Custom `contentEditable` surfaces require explicit roles and ARIA attributes (like `role="textbox"` and `aria-multiline="true"`) to be properly recognized by screen readers, and their associated toolbars should be marked with `role="toolbar"`.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap formatting controls in a container with `role="toolbar"`.
