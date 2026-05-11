## 2025-03-08 - Accessible Site Chatbot Widget
**Learning:** Floating widgets like chatbots lack keyboard accessibility by default. Using React's `useEffect` with tracking refs to conditionally focus the widget content on open, restoring focus on close, and adding `Escape` dismissal with `aria-expanded` significantly improves screen reader and keyboard user experiences.
**Action:** When building or maintaining interactive overlays/panels, always manage focus programmatically on state changes and bind toggle buttons with ARIA states (`aria-expanded`, `aria-controls`).
