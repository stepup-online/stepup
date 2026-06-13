## 2026-06-13 - Add accessibility attributes to custom rich text editor
**Learning:** Custom contentEditable surfaces need explicit roles to be accessible. By default screen readers don't know they are multiline text inputs.
**Action:** Apply role="textbox", aria-multiline="true", and an aria-label to custom contentEditable elements, and wrap formatting controls in a container with role="toolbar".
