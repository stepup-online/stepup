## 2025-05-31 - Make contentEditable surfaces accessible
**Learning:** Custom contentEditable components (like rich text editors) are functionally text areas but screen readers won't announce them correctly by default.
**Action:** Always add role="textbox", aria-multiline="true", and an aria-label to the editable element, and wrap any associated formatting controls in a parent container with role="toolbar" and its own aria-label.
