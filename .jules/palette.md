## YYYY-MM-DD - [Rich Text Editor Accessibility]
**Learning:** Custom `contentEditable` surfaces require explicit ARIA roles and properties (`role="textbox"`, `aria-multiline="true"`, `aria-label`) to be properly announced by screen readers, unlike standard `<textarea>` elements. Additionally, formatting controls should be wrapped in a container with `role="toolbar"`.
**Action:** Always ensure custom editable surfaces have the necessary ARIA roles and properties, and group related formatting actions within a `role="toolbar"` container.
