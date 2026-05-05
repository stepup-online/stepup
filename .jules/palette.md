## 2024-05-05 - Floating Widget Focus Management
**Learning:** For interactive floating widgets (like chatbots or support panels) that rely on programmatic visibility toggling, relying purely on React state without explicit focus management creates significant accessibility barriers. Users relying on keyboards or screen readers can easily get trapped or lose context when the widget opens and closes.
**Action:** When creating or modifying widgets with open/close state, always ensure:
1. The toggle button includes `aria-expanded` and `aria-controls` bindings.
2. An `Escape` key listener is present to dismiss the widget.
3. A `useEffect` explicitly calls `.focus()` on a designated inner element when opened.
4. A `useEffect` specifically returns focus to the toggle button `.focus()` when closed.
5. Use a ref like `isInitialMount = useRef(true)` to avoid incorrectly stealing focus when the component first mounts.
