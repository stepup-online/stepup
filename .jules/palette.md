## 2024-05-22 - ContentEditable Accessibility
**Learning:** Custom contentEditable surfaces and their toolbars require explicit ARIA roles (textbox, toolbar), multiline flags, and labels for screen readers to properly announce them as interactive input areas.
**Action:** Always add role='textbox', aria-multiline, aria-label, and role='toolbar' when building custom rich text editors.
