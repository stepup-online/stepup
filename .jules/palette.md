## 2024-05-03 - Chatbot A11y
**Learning:** The interactive chatbot widget was missing key accessibility features: focus management upon opening and keyboard dismissal (Escape key). Without these, keyboard users would struggle to interact with or dismiss the widget.
**Action:** Always ensure floating interactive widgets receive programmatic focus when revealed and support standard keyboard dismissal patterns like the Escape key, along with correct ARIA attributes like aria-expanded.
