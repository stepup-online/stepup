## 2024-05-19 - Conditionally Rendered Interactive Widgets (e.g. Chatbots)
**Learning:** For conditionally rendered interactive widgets (like site chatbots or modals), users (and screen readers) easily lose context if focus doesn't move to the new content and if there is no quick way to dismiss it via the keyboard.
**Action:** When adding widgets like a Chatbot toggle, always ensure the primary input receives `autoFocus`, the widget has an `Escape` keydown handler for quick dismissal, and the toggle button accurately communicates its state via `aria-expanded` and `aria-controls`.
