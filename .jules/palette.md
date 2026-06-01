## 2026-06-01 - Make rich text editor accessible
**Learning:** Custom contentEditable surfaces need explicit roles and aria labels (role="textbox", aria-multiline="true") to be properly interpreted by screen readers. Associated controls need a parent container with role="toolbar".
**Action:** Apply these roles and aria attributes when creating custom editable areas.
