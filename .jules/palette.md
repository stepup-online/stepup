## YYYY-MM-DD - Add confirmation dialog for delete actions
**Learning:** Adding a native `window.confirm` dialogue to destructive operations (like deleting jobs or candidates) adds a necessary layer of friction that prevents accidental data loss. This is a common and highly effective micro-UX pattern for lists of entities.
**Action:** Always wrap delete API requests within a confirmation prompt in list interfaces, especially when the actions are immediately available via inline buttons.
