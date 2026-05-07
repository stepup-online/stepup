## 2025-03-08 - Added accessible focus management to SiteChatbot
**Learning:** Interactive floating panels missing focus management break keyboard accessibility. Focusing an input inside the panel on reveal is not enough; focus must be explicitly returned to the toggle button upon dismissal, using `useRef` to skip the initial mount and prevent focus stealing.
**Action:** When creating toggleable UI widgets, implement `aria-expanded` on the trigger, auto-focus the first element inside when opened, and restore focus to the trigger when closed.
