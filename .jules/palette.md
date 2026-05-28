## 2024-05-28 - Adding ARIA attributes to contentEditable
**Learning:** Custom `contentEditable` surfaces (like rich text editors) are completely opaque to screen readers by default. They don't announce themselves as text inputs, and their associated formatting toolbars aren't recognized as toolbars.
**Action:** Always explicitly add `role='textbox'` and `aria-multiline='true'` (along with an `aria-label`) to `contentEditable` div elements. Group associated formatting buttons inside a parent container with `role='toolbar'`.
