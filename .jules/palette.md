## 2024-05-18 - Improve accessibility of Site Chatbot toggle

**Learning:** Missing `aria-expanded` and `aria-controls` on the toggle button for a custom popover/chatbot interface makes it difficult for screen reader users to understand the state of the panel and navigate to its content.

**Action:** Whenever creating a custom toggle button that shows/hides a panel, ensure to include `aria-expanded` tied to the open state, and `aria-controls` linking the button to the ID of the panel.
