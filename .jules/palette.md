## 2025-05-21 - Add ARIA expanded state to chatbot toggle
**Learning:** Found an interactive toggle button for a chatbot panel lacking essential ARIA attributes, leaving screen reader users without context on the button's state (open/closed) or its target.
**Action:** Always pair a disclosure button with `aria-expanded` reflecting its open state and `aria-controls` pointing to the ID of the collapsible panel it toggles.
