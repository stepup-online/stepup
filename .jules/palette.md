## 2025-05-07 - Interactive Widget Accessibility
**Learning:** Interactive floating panels (like chatbots) require explicit programmatic focus management and Escape-key dismissal to be fully keyboard accessible. React's conditional rendering often drops focus when components mount/unmount.
**Action:** Use a `useRef` initialized to true (`isInitialMount`) within a `useEffect` triggered by the open state to ensure focus is correctly moved to the first input on open, and returned to the toggle button on close, while skipping the initial render.
