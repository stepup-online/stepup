## 2026-06-05 - Accessible Rich Text Editors
**Learning:** Custom contentEditable surfaces require specific ARIA attributes to be screen reader friendly.
**Action:** Apply role="textbox", aria-multiline="true", and an aria-label to the editable element, and wrap formatting controls in a container with role="toolbar".
