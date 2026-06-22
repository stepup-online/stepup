## YYYY-MM-DD - [Custom Rich Text Editor Accessibility]
**Learning:** Custom `contentEditable` surfaces lack default semantics, making them invisible to screen readers as text inputs. Formatting toolbars also lack structural context without proper roles.
**Action:** Always apply `role="textbox"`, `aria-multiline="true"`, and `aria-label` to editable divs, and wrap controls in `role="toolbar"`.
