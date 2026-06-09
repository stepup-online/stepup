## 2024-05-15 - Rich Text Editor Accessibility
**Learning:** Custom contentEditable components are completely opaque to screen readers by default. They need explicit ARIA roles (textbox for the surface, toolbar for the buttons), aria-multiline, and aria-labels to be usable.
**Action:** Always verify keyboard focus and screen reader visibility when using contentEditable or building custom rich text surfaces.
