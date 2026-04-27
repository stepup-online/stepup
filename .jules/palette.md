## 2024-04-27 - Esc to Close Modals/Popups
**Learning:** For conditional, interactive components like Chatbots or modals, adding an explicit "Escape" key listener is crucial for keyboard accessibility because it allows users to dismiss the popup without having to tab back to the close button.
**Action:** Always add a `useEffect` global `keydown` listener to listen for the `Escape` key and toggle the state variable when implementing custom overlay components. Ensure you use `aria-controls` and `aria-expanded` on the toggle button to make the relationship explicit for screen readers.
