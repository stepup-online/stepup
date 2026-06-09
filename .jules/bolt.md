## 2026-06-09 - Batching Promise.all map calls
**Learning:** N+1 query structures frequently hide within `Promise.all(arr.map(fn))` invocations. Pre-initializing Maps prevents undefined key crashes.
**Action:** When mapping DB queries across arrays, use an explicit batched fetch using the `{ in: ids }` operator, populate a pre-initialized Map, and resolve using `Promise.all`.
