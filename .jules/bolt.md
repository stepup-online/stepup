## YYYY-MM-DD - [Redundant string normalization in search algorithms]
**Learning:** In scoring algorithms that evaluate multiple metrics over the same text fields, redundant string normalization (`toLowerCase()`, `.replace()`) inside helper functions like `countMatches` can create a significant CPU bottleneck, particularly when iterating over large datasets or numerous tokens.
**Action:** Always hoist string normalization to the top level of the scoring function and pass the already-normalized strings down to inner loop helpers to avoid redundant CPU work.
