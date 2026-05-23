
## 2026-05-23 - Rich Text Editor Accessibility
**Learning:** Custom contentEditable elements lack native semantics, leaving screen reader users without context about the editing surface or its associated formatting controls.
**Action:** Add role='textbox' and aria-multiline='true' to the contentEditable surface, and wrap formatting controls in a container with role='toolbar'.
