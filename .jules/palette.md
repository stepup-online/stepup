## 2026-05-25 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces lack implicit semantic roles, leaving screen readers without context. Button groups controlling formatting also require explicit grouping semantics.
**Action:** Always add `role='textbox'`, `aria-multiline='true'`, and an `aria-label` to contentEditable surfaces, and wrap formatting buttons in a container with `role='toolbar'`.
