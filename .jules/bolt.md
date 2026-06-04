## 2024-06-25 - React Component Array Search Memoization
**Learning:** Found multiple instances of identical `Array.find()` lookups directly embedded within JSX conditional rendering logic in a complex component. Each occurrence triggered a redundant O(N) array scan on every React render evaluation.
**Action:** When working with array data and single selections, explicitly memoize the `.find()` operation with `useMemo` at the top level of the component and reuse the output reference instead of performing the lookup sequentially inside the JSX loop or render block.
