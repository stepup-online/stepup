## 2025-03-05 - Chatbot Focus Management and ARIA
**Learning:** When creating slide-out panels or togglable chatbots, users relying on keyboards/screen readers lose context if focus isn't deliberately managed. Additionally, toggles must declare their state (`aria-expanded`) and relationship (`aria-controls`) to the panel.
**Action:** Next time building a toggleable panel, always map `aria-expanded` on the trigger, `role="region"` on the panel, and use a `ref` + `useEffect` to focus the primary input when opened.
