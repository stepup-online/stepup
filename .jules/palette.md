## 2024-05-26 - Accessible contentEditable surfaces
**Learning:** Custom contentEditable surfaces (like rich text editors) require explicit ARIA roles and attributes to be accessible to screen readers, as they don't inherently communicate their purpose or structure like native inputs do. Grouping formatting buttons with a toolbar role is also essential for keyboard and screen reader navigation.
**Action:** Always add `role='textbox'`, `aria-multiline='true'`, and an `aria-label` to contentEditable elements, and group formatting buttons inside a parent container with `role='toolbar'`.
