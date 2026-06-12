## 2024-06-12 - Accessible Rich Text Editors
**Learning:** Custom contentEditable surfaces lack built-in accessibility roles, making them confusing for screen reader users who expect a standard textbox experience.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom editable surfaces, and use `role="toolbar"` for formatting controls.
