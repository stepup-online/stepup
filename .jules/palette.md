## 2026-05-27 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces and their formatting toolbars require explicit ARIA roles (textbox, toolbar) and properties (aria-multiline) for proper screen reader support.
**Action:** Always add role='textbox', aria-multiline='true', and an aria-label to contentEditable elements, and wrap formatting buttons in a role='toolbar' container.
