## 2024-05-24 - Conditionally Rendered Interactive Widgets Accessibility
**Learning:** Conditionally rendered interactive widgets, such as chat panels, fail basic keyboard accessibility if they do not automatically receive focus when opened and cannot be dismissed easily without a mouse.
**Action:** When creating conditionally rendered interactive widgets (like chatbots or modals), ensure the primary input field manages focus (e.g., using `autoFocus`) and that the widget can be dismissed via the `Escape` key to maintain full keyboard accessibility.
