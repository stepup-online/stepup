## YYYY-MM-DD - Improve Site Chatbot Accessibility
**Learning:** Dialog widgets need to be fully keyboard navigable (e.g., closing with the Escape key) and clearly labeled for screen readers using `aria-expanded`, `aria-controls`, and `role="dialog"` to ensure users understand the component state and function.
**Action:** Always implement keyboard event listeners for floating panels or dialogs and bind them with standard ARIA attributes.
