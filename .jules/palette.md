## 2024-05-24 - Content Editable Accessibility
**Learning:** React `contentEditable` div elements used for rich text editing lack implicit ARIA roles and keyboard interaction semantics. Screen readers will often announce them as a generic group or text node without indicating that it's a multi-line input field.
**Action:** Always add `role="textbox"`, `aria-multiline="true"`, and an `aria-label` to `contentEditable` divs to ensure they are properly identified as rich text inputs to assistive technologies.
