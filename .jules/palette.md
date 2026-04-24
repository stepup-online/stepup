## 2025-04-24 - Interactive Widget Accessibility
**Learning:** Conditionally rendered interactive elements (like chatbots or modals) that lack `autoFocus` or `Escape` key dismissal force users to rely on a mouse, causing friction and breaking expectations.
**Action:** Always map the Escape key to close conditional interactive widgets and use `autoFocus` (or manage focus programmatically) for the primary input field to immediately capture keyboard interactions when opened.
