## YYYY-MM-DD - Missing Aria Expanded on Custom Popovers
**Learning:** Custom toggleable panels (like chatbots or dropdowns) in this app often miss `aria-expanded` and `aria-controls` attributes, which are critical for screen reader users to understand the state and relationship of the toggled content.
**Action:** Always check interactive toggle components for `aria-expanded` and `aria-controls` bindings to their respective panels.
