## YYYY-MM-DD - Optimized budget summary DB fetch
**Learning:** Found a case where large sets of database records were being joined and fully hydrated in memory only for the extra hydrated relations to be completely ignored. Adding strict selects and skipping unnecessary hydration functions stops N+1 type issues.
**Action:** Before calling relation hydration functions like hydrateSpendLinks, check if the consumer method actually needs the relations. If not, only query the needed fields using select to avoid heavy operations.
