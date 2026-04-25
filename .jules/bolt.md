## 2026-04-25 - Bank Recon Auto-Match Bottleneck
**Learning:** The `findAutoMatchTarget` function executes multiple sequential database queries (`findFirst`) inside a `for` loop over un-matched statement lines. This is a classic N+1 query problem, making auto-matching O(n) relative to the number of imported bank statement lines.
**Action:** Refactor `findAutoMatchTarget` to implement a 'pool-aware' pattern that accepts a pre-fetched batch of target candidates, minimizing database queries during auto-matching.
