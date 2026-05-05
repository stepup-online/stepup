## 2026-05-05 - Focus Management for Interactive Widgets
**Learning:** When building interactive widgets like chatbots, focus needs to be programmatically managed on open/close and dismissible via Escape. Also, restoring focus on close requires skipping the initial mount to prevent stealing focus.
**Action:** Always use a tracking ref (e.g., isInitialMount) to skip the first execution when implementing programmatic focus management triggered by a toggled visibility state.
