---
status: next
---

# Tag sidebar: top N tags

Explore: tag sidebar showing the top N tags (plus a filter box for the rest) instead of all of them.
The main account has over 800 distinct tags, most of them used once.

**Speed isn't a problem, so no indexes or caching are needed.** The database check on 2026-12-29
([run](https://github.com/aljorhythm/tack/actions/runs/52553104961)): 5 accounts and 720 tacks in
all, 715 of them and 816 tags in the biggest account. Every query a profile makes scans all of
`tacks`, and takes 1 to 2 ms. Look again if tacks grow to tens of thousands.
