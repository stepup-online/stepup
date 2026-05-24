## 2026-05-24 - Accessible Rich Text Editor
**Learning:** Custom contentEditable surfaces lack default semantic meaning for screen readers. Grouping formatting buttons with role='toolbar' ensures screen readers announce the actions as a cohesive group.
**Action:** Always enforce ARIA textbox properties on contentEditable elements and encapsulate related control buttons in a toolbar role.
