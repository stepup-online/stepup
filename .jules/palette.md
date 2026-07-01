## YYYY-MM-DD - [Rich Text Editor Accessibility]
**Learning:** Custom `contentEditable` divs require `role="textbox"` and `aria-multiline="true"` to be properly recognized by screen readers, and icon-heavy or shorthand toolbar buttons (like "B", "I") should have descriptive tooltips (`title`) and `aria-label`s for both visual usability and accessibility.
**Action:** Always add `role="textbox"`, `aria-multiline="true"`, and `aria-label` to custom `contentEditable` elements, and ensure all toolbar buttons have descriptive accessible names.
