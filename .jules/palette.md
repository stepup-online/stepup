## 2024-05-22 - Add aria-expanded to chatbot toggle
**Learning:** Found a custom collapsible component (`SiteChatbot`) that toggled visibility based on state but was missing the crucial `aria-expanded` attribute, leaving screen reader users unaware of the panel's open/closed state.
**Action:** Always ensure custom toggles, drawers, and collapsibles bind their visibility state to the `aria-expanded` attribute on their respective trigger buttons.
