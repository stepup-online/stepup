## 2024-05-24 - Adding ARIA Roles to Custom ContentEditable Surfaces
**Learning:** Custom contentEditable surfaces (like rich text editors) lack semantic meaning for screen readers. Grouping toolbar buttons inside a parent container with role='toolbar' and adding ARIA attributes (role='textbox', aria-multiline='true', and an aria-label) to the contentEditable surface are necessary for accessibility.
**Action:** Always ensure that custom inputs or rich text editors have the correct semantic roles to guarantee keyboard navigation and screen reader support.
