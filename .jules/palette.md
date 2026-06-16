## YYYY-MM-DD - Accessible Rich Text Editors
**Learning:** Custom `contentEditable` elements do not implicitly receive semantic roles or multiline properties like native textareas do, leaving screen readers unaware of their true purpose and capabilities.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom `contentEditable` surfaces, and wrap associated formatting controls in a `role="toolbar"` container.
