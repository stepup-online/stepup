## 2025-03-09 - Accessible Rich Text Editor
**Learning:** Custom `contentEditable` surfaces require explicit accessibility attributes (`role="textbox"`, `aria-multiline="true"`, and an `aria-label`) to be read correctly by screen readers, and their formatting controls should be grouped with `role="toolbar"`.
**Action:** Always apply ARIA roles and labels to custom inputs that deviate from standard HTML form elements.
