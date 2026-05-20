## 2024-05-20 - Add aria-expanded to chatbot toggle
**Learning:** Found that custom toggle elements like the chatbot trigger often miss the `aria-expanded` attribute, which is crucial for screen readers to announce the current state of collapsible content.
**Action:** Always ensure custom toggles have `aria-expanded` bound to their state, and consider adding an `id` to the panel and `aria-controls` to the toggle for full accessibility.
