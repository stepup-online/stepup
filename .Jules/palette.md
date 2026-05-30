## 2024-05-30 - Accessible contentEditable fields
**Learning:** Raw `contentEditable` div elements lack inherent semantic meaning for screen readers. Using them to build rich text editors creates an accessibility gap where users aren't informed they are entering a multiline text area.
**Action:** Always apply `role="textbox"` and `aria-multiline={true}` to custom `contentEditable` components. Additionally, ensure the surrounding formatting controls have `role="toolbar"` for proper semantic grouping.
