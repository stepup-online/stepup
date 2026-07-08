## YYYY-MM-DD - Dynamic Form Status Updates Accessibility
**Learning:** Dynamic form status updates (such as error or success messages) are not automatically announced by screen readers.
**Action:** Apply `aria-live="polite"` (for general updates/status) or `aria-live="assertive"` (for validation errors) to the message container elements to ensure accessibility.
