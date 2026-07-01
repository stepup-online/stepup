## 2024-07-01 - Initial Bolt Setup
**Learning:** Performance optimizations should be small, focused, and measurable. Avoid premature optimizations or changes that make code unreadable.
**Action:** Follow the boundaries, run tests and linters before PR, and document impact correctly in PR descriptions.
## YYYY-MM-DD - Optimize countMatches for search performance
**Learning:** Manual string traversal using `indexOf` and a `while` loop can be slower than utilizing optimized built-in string methods like `split` for counting occurrences, which improves both performance and readability.
**Action:** Use built-in string methods for common operations rather than writing manual loops unless the built-in methods are proven to be a bottleneck.
