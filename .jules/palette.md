## 2024-06-02 - Custom contentEditable Accessibility
**Learning:** Custom `contentEditable` surfaces (like rich text editors) are completely opaque to screen readers by default. They require explicit ARIA roles (`role="textbox"`, `role="toolbar"`) and properties (`aria-multiline`, `aria-label`) to be interpreted correctly as interactive text areas with formatting options.
**Action:** Always verify custom interactive surfaces, especially those mimicking standard HTML elements like textareas or inputs, have the correct ARIA roles and labels applied, including their associated control toolbars.
