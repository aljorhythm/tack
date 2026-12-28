---
status: next
---

# Tag sidebar: top N tags, after checking query performance

Explore: tag sidebar showing the top N tags (plus a filter box for the rest) instead of all of them;
the main account has 837 distinct tags, 561 used once. **Check query performance first:** the code
creates no MongoDB indexes, so every profile view scans `tacks` by `userId` and `$unwind`s every tag
to count them. Run the `database check` workflow on `main` (`gh workflow run db-check.yml`): it
prints prod's indexes and how those queries run. Then consider indexes `{userId: 1, created_at: -1}`
and `{userId: 1, tags: 1}`, and whether tag counts need caching
