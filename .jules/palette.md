## 2024-05-01 - Interactive Widget Focus Management
**Learning:** For interactive floating widgets (like `SiteChatbot`) that toggle visibility via CSS classes rather than full unmount/remount, React's `autoFocus` prop is insufficient because it only fires on the initial mount.
**Action:** When building interactive panels, use `useRef` combined with a `useEffect` hooked into the visibility state (`open`) to programmatically call `.focus()` on the primary input, and implement `Escape` key dismissal to ensure complete keyboard accessibility.
