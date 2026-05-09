## 2024-05-18 - Chatbot Keyboard Accessibility
**Learning:** Floating panels and chatbots in the application lack programmatic focus management and Escape key dismissal by default, leading to trapped focus and poor keyboard accessibility.
**Action:** When implementing toggled widgets, consistently apply a tracking ref to prevent initial mount focus stealing, add Escape key document listeners with cleanup, and use `aria-expanded` on the trigger button.
