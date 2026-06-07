## 2024-05-24 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces require explicit ARIA attributes (role="textbox", aria-multiline="true", and an aria-label) to be accessible to screen readers, along with role="toolbar" for associated formatting controls.
**Action:** Always apply these ARIA roles and properties when building custom rich text inputs instead of relying on default div semantics.
