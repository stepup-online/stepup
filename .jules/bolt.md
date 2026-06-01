## 2024-06-01 - Avoid redundant array loops
**Learning:** Found several components using `array.map()` and `array.find()` incorrectly during render where an item lookup or calculation is being performed inside the `.map()`, creating O(N*M) or O(N^2) complexity. This causes excessive processing in the React render loop.
**Action:** Extract lookups into `useMemo` hash maps (dictionaries) at the component root or precompute the result.
