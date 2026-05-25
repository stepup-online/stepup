## 2024-05-25 - Improve Rich Text Editor Accessibility
**Learning:** Custom `contentEditable` components need explicit ARIA roles to be recognized as text areas by screen readers. A `div` with `contentEditable` doesn't automatically get the semantics of a `textarea`.
**Action:** Always add `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to `contentEditable` surfaces, and group formatting buttons inside a parent container with `role="toolbar"`.
