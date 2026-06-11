## 2024-06-11 - Adding ARIA attributes to contentEditable
**Learning:** `contentEditable` surfaces require manual additions of `role="textbox"` and `aria-multiline="true"` as they are opaque to screen readers by default. Custom toolbars paired with them also need explicit `role="toolbar"` and `aria-label`s.
**Action:** When creating or modifying a custom rich text editor, ensure these ARIA attributes are included to make it accessible to assistive technologies.
