## $(date +%Y-%m-%d) - Added ARIA attributes to Chatbot Toggle
**Learning:** Disclosure widgets (like expandable chatbot panels) need explicit ARIA bindings (`aria-expanded` and `aria-controls` with a matching `id`) to be fully accessible for screen readers, ensuring users understand they control an off-canvas or dropdown element.
**Action:** When implementing custom toggle buttons that expand/collapse sibling or child panels, always use the `aria-expanded` and `aria-controls` pattern.
