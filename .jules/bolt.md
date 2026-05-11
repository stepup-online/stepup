## 2024-05-18 - Database aggregations over fetching all records
**Learning:** Fetching entire records into memory via `findMany` just to perform length or simple filtering is very inefficient when dealing with potentially large datasets.
**Action:** Always replace `findMany` followed by `.length` or filtering with database-level `count` aggregations to minimize data transfer and memory overhead.
