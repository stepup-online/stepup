## 2024-06-10 - Accessible ContentEditable Rich Text Editor
**Learning:** Custom `contentEditable` surfaces and their formatting controls require specific ARIA roles to be recognized correctly by screen readers. A `contentEditable` div should act as a multiline textbox, while its controls should be grouped as a toolbar.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom editable surfaces, and wrap formatting controls in a container with `role="toolbar"`.
