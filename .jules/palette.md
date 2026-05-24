## 2026-05-24 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces need explicit ARIA roles (textbox), multiline attributes, and accessible labels, while their formatting buttons should be grouped in a toolbar role.
**Action:** Always add role='textbox', aria-multiline='true', and an aria-label to contentEditable elements, and wrap their controls in a role='toolbar' container.
