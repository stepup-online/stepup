## YYYY-MM-DD - Accessible contentEditable elements
**Learning:** Custom `contentEditable` elements lack semantic meaning and can be confusing for screen reader users if they aren't explicitly identified as multiline textboxes.
**Action:** Always add `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom `contentEditable` surfaces, and group associated formatting controls in a `role="toolbar"`.
