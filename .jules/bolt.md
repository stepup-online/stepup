## 2024-05-15 - In-Memory Length Calculation vs Prisma Count
**Learning:** In nested Prisma queries and overall data aggregations, bringing entire tables into Node.js memory just to calculate lengths (e.g. `services.length`) is highly inefficient and creates significant memory bloat, risking Out-Of-Memory (OOM) errors and slow response times.
**Action:** Use native Prisma `.count()` methods where possible to fetch scalar counts directly from the database engine instead of fetching all records into memory.
