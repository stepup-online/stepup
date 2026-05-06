## 2025-05-06 - Interactive Widgets Need Keyboard Esc & Focus Management
**Learning:** Interactive widgets like `site-chatbot.tsx` are missing basic programmatic focus management, aria-expanded properties, and keyboard (Escape) dismissal, creating an accessibility trap.
**Action:** When working on interactive floating UI like chatbots or dropdowns, use a `useRef` to focus the main interactive element upon opening, bind `aria-expanded` to the open state, and attach `Escape` key listeners on the document to support keyboard users.
