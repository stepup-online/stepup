## 2024-05-24 - Accessibility attributes for custom ContentEditable rich text editors
**Learning:** Custom `contentEditable` elements and their accompanying formatting controls are not natively interpreted by screen readers.
**Action:** Always add `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to custom `contentEditable` editors, and wrap their toolbars with `role="toolbar"` to provide semantic context for assistive technologies.
