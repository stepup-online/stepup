## YYYY-MM-DD - Double String Normalization in Hot Paths
**Learning:** Performing regex string replacement and lowercasing inside nested loops or scoring functions that already receive normalized data creates massive performance bottlenecks (O(N) operations per item).
**Action:** Always ensure strings are normalized once at the boundary of a search/score function and pass the pre-normalized strings to inner utility functions like `countMatches`.
