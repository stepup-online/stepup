## 2024-05-18 - Make contentEditable surfaces accessible
**Learning:** Custom `contentEditable` surfaces used as rich text editors lack default screen reader semantics.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to the `contentEditable` element, and wrap formatting controls in a container with `role="toolbar"` and `aria-label`. Ensure buttons have `title` and `aria-label` attributes.
