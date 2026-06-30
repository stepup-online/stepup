## 2025-02-28 - Add Aria-Expanded to Expandable Buttons
**Learning:** Expanding/collapsing a custom dropdown menu or widget in the UI should announce its state using the `aria-expanded` and `aria-controls` attributes so screen readers can correctly identify the state.
**Action:** Next time I encounter a custom expanded element controlled by a toggle button, I will make sure it has these attributes, along with an explicit `id` on the container so the user knows what element is being toggled.
