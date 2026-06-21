## YYYY-MM-DD - [Rich Text Editor Accessibility Improvements]
**Learning:** ContentEditable elements need explicit roles (`role="textbox"`) and attributes (`aria-multiline="true"`, `aria-label`) to be accessible to screen readers, and associated formatting controls need `role="toolbar"`.
**Action:** Always verify that custom editor components and rich text surfaces have full ARIA coverage when implementing them, instead of relying on default browser behavior.
