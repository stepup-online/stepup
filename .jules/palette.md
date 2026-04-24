## 2026-04-24 - Interactive Widget Focus Management
**Learning:** Conditionally rendered interactive widgets (like chatbots or modals) require explicit focus management (e.g., using a `ref` and `useEffect`) on their primary input field when opened to ensure a seamless and accessible keyboard navigation experience.
**Action:** When adding or reviewing conditionally rendered interactive components, always verify that focus is intentionally directed to the first actionable element to save users an unnecessary click or tab sequence.
