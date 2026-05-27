## 2024-05-18 - Added Accessibility Attributes to Rich Text Editor
**Learning:** Custom contentEditable components require explicit ARIA attributes like role="textbox" and aria-multiline="true" to be properly recognized by screen readers, and formatting buttons should be grouped within a role="toolbar".
**Action:** Always add semantic ARIA roles to custom interactive surfaces like rich text editors to ensure full keyboard and screen reader accessibility.
