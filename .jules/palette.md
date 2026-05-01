## 2024-05-01 - Chatbot Widget Focus Management
**Learning:** Interactive floating panels or chatbot widgets often miss full keyboard support, trapping users or forcing mouse usage.
**Action:** When building conditionally rendered widgets, apply `autoFocus` to the primary input so users can type immediately, and implement an `Escape` key listener that safely dismisses the widget and returns focus to the trigger button for a seamless keyboard journey.
