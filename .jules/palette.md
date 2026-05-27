## 2024-05-23 - Rich Text Editor Accessibility
**Learning:** Custom contentEditable surfaces lack built-in accessibility semantics, requiring explicit ARIA roles (textbox) and properties (aria-multiline). Toolbars also need role="toolbar" to group formatting options properly.
**Action:** Always add role="textbox", aria-multiline="true", and aria-label to contentEditable elements, and wrap associated formatting controls in a role="toolbar" container.
