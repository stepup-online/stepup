## YYYY-MM-DD - Accessible contentEditable surfaces
**Learning:** Custom `contentEditable` surfaces are not recognized as accessible text inputs by default.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the editable element, and wrap associated formatting controls in a container with `role="toolbar"`.
