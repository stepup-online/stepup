## 2026-06-07 - Add ARIA attributes to custom contentEditable rich text editors
**Learning:** Custom contentEditable surfaces require explicit ARIA attributes (role="textbox", aria-multiline="true", aria-label) to be accessible, as well as role="toolbar" on their formatting controls, otherwise screen readers cannot correctly interpret them as rich text input fields.
**Action:** Always apply role="textbox", aria-multiline="true", and aria-label to any custom contentEditable implementation, and group associated formatting controls in a role="toolbar" container.
