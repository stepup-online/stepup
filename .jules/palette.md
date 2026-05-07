## 2024-05-07 - Interactive Widget Keyboard Accessibility
**Learning:** Conditionally rendered chatbot widgets trap keyboard users if focus isn't programmatically shifted to the input upon opening and restored to the toggle button upon closing. Additionally, global escape key listeners need proper cleanup to prevent memory leaks in React.
**Action:** Always implement a combination of `aria-expanded`, conditional `useEffect` focus management (using an initial mount check), and `Escape` key dismissal with cleanup for any floating or toggled UI panels.
