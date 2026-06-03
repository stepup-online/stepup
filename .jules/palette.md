## 2024-05-18 - [Accessibility] Improve rich text editor semantic roles
**Learning:** Custom `contentEditable` surfaces require explicit ARIA roles (`role="textbox"`, `aria-multiline="true"`) and labels to be accessible, as they lack the native semantics of `<textarea>`. Formatting controls should also be grouped within a `role="toolbar"`.
**Action:** Always apply explicit roles, multiline attributes, and ARIA labels when building custom text editors or content-editable surfaces instead of relying purely on visual styling.
