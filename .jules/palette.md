## 2025-06-13 - Add Accessibility to Rich Text Editor
**Learning:** For custom `contentEditable` surfaces (like rich text editors), it's important to explicitly add `role="textbox"` and `aria-multiline="true"` since it behaves like a textarea but is rendered using a `div`. Additionally, a group of formatting buttons should be wrapped in a container with `role="toolbar"`.
**Action:** When implementing custom text editors or formatting controls in the future, always apply appropriate ARIA roles to correctly expose them to assistive technologies.
