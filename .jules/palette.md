## 2023-11-20 - Accessible ContentEditable Rich Text Editor
**Learning:** Custom `contentEditable` surfaces require explicit ARIA attributes including `role='textbox'`, `aria-multiline='true'`, and an `aria-label`. Associated formatting buttons should be grouped inside a parent container with `role='toolbar'` to ensure screen readers understand the context and purpose.
**Action:** When implementing custom rich text editors or editable surfaces, always add the `role="textbox"` and `aria-multiline="true"` attributes to the editable div and group controls in a `role="toolbar"`.
