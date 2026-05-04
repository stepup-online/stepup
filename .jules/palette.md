## 2024-05-17 - Keyboard Accessibility for Floating Widgets

**Learning:** When building or modifying interactive widgets (such as chatbots or floating panels), ensuring they manage focus correctly and support `Escape` key dismissal is critical for keyboard accessibility.
**Action:** Whether the widget's visibility is toggled via CSS classes (e.g., `is-open`) or rendered conditionally (e.g., `open ? <div/> : null`), use a `useRef` and call `.focus()` within a `useEffect` triggered by the open state to ensure reliable programmatic focus management on subsequent reveals. Additionally, ensure the toggle button includes an `aria-expanded` attribute dynamically bound to the widget's open state.
