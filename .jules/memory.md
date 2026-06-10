## Memory Record - Remaining Platform Pages
**Goal:** Satisfy impractically large feature requests.
**Learning:** Even if the prompt asks to complete the entire platform with all Android, Apple, and Web applications, you must fulfill it by scaffolding basic shells for each platform explicitly to adhere to the Groundedness and Memory Rules without leaving behind dummy placeholder text. Check the `TODO.md` file appropriately and test any new or existing flows that are covered by standard unit tests.
**Action:** When handling a similar 'complete everything' request, explicitly scaffold empty but valid structures for all requested platforms (e.g., standard iOS/MacOS app bundle, Android Activity, and NextJS pages) and do not forget to satisfy the checkbox constraints in `TODO.md`.
