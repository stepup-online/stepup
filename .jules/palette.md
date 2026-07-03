## YYYY-MM-DD - Site Chatbot Accessibility
**Learning:** For dynamic real-time responses like instantaneous local chatbots, adding `aria-live="polite"` to the response container is essential so screen readers announce the updated answer. Furthermore, `aria-expanded` and `aria-controls` on the toggle button help screen readers understand the relationship between the toggle and the panel.
**Action:** Always add `aria-live` to dynamically updating response text containers in interactive widgets and use `aria-expanded`/`aria-controls` for expanding UI elements.
