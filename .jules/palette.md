## 2024-04-29 - Widget Keyboard Accessibility
**Learning:** For UX/accessibility enhancements on conditionally rendered interactive widgets (like chatbots or modals), ensure the primary input field manages focus (e.g., using autoFocus) and that the widget can be dismissed via the Escape key to maintain keyboard accessibility.
**Action:** Always add `autoFocus` to the primary interactive element of conditionally rendered widgets, and use a document `keydown` event listener for `Escape` to close them.
