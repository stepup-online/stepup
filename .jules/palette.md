## YYYY-MM-DD - [Added accessibility roles and labels to custom rich text editor]
**Learning:** Custom `contentEditable` surfaces and toolbars require explicit ARIA roles (`role="textbox"`, `role="toolbar"`) and labels to be accessible to screen readers, as they don't inherit native input semantics.
**Action:** When implementing custom interactive surfaces like rich text editors, always apply `role="textbox"`, `aria-multiline="true"`, and appropriate `aria-label` attributes to the editable element, and wrap controls in a `role="toolbar"`.
