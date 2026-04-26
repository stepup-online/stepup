## 2024-04-26 - [Add Escape key dismissal and auto-focus to ATMA Chatbot]
**Learning:** Adding `autoFocus` to an initially hidden but permanently mounted component (like a chatbot panel that uses CSS classes to hide/show) causes focus hijacking on page load and fails to focus the input when the user actually opens the panel.
**Action:** Always use a `ref` and call `ref.current?.focus()` inside a `useEffect` that depends on the `open` state when managing focus for conditionally visible elements that remain in the DOM.
