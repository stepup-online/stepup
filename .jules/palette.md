## 2024-05-28 - Custom contentEditable Accessibility
**Learning:** Custom `contentEditable` surfaces lack default semantic meaning for assistive technologies, behaving just as generic blocks.
**Action:** When implementing a rich text editor using `contentEditable`, always explicitly add `role="textbox"`, `aria-multiline="true"`, and an `aria-label` (often matching the placeholder) to the editable surface. Group associated formatting actions in a container with `role="toolbar"` and a descriptive `aria-label`.
