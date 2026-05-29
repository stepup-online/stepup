## 2025-02-28 - ARIA Attributes for Custom Rich Text Editor

**Learning:** Custom `contentEditable` elements, while visually mimicking text areas, lack native accessibility semantics. Screen readers do not inherently announce them as input fields, and their associated formatting buttons lack context unless explicitly grouped.
**Action:** When building custom rich-text editors, always add `role="textbox"` and `aria-multiline="true"` to the `contentEditable` surface. Provide an accessible name using `aria-label` (often mirroring the placeholder text). Crucially, group formatting buttons inside a container with `role="toolbar"` and a descriptive `aria-label` so screen reader users understand the controls are related to text formatting.
