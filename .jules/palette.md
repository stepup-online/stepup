## YYYY-MM-DD - Dynamic Form Feedback
**Learning:** Screen readers do not automatically announce dynamic form status updates (error/success messages) in React components.
**Action:** Always apply `aria-live="polite"` (for general updates) or `aria-live="assertive"` (for validation errors) to the message container elements.
