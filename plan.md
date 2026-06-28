1. Modify `getSummary` in `apps/api/src/modules/gst/gst.service.ts` to use Prisma's aggregation functions instead of fetching all records and processing them in memory.
2. Verify the changes using a targeted `grep`.
3. Complete pre-commit steps to ensure proper testing, verification, review, and reflection are done.
4. Submit the PR using the `submit` tool with appropriate PR title and description.
