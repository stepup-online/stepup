## YYYY-MM-DD - Add aria-expanded and aria-controls to site chatbot
**Learning:** An expandable chatbot widget like ATMA requires `aria-expanded` and `aria-controls` for screen reader users to understand its state and relation to the panel content. The panel must have an `id` that matches the `aria-controls` attribute.
**Action:** Always link expandable UI elements (chatbots, accordions, dropdowns) with their content panels using `aria-expanded` on the toggle and `aria-controls` matching the panel's `id`.
