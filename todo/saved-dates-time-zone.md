---
status: later
---

# Search saved dates in your own time zone

`saved:2026-11-28` is that day in UTC, but the list shows dates in your time zone, so a tack saved
near midnight can be a day off what you searched for (in Singapore, one saved before 8 in the
morning). `saved:week` and `saved:month` aren't affected: they count back from now.

**Proposed:** the browser tells the server its time zone (a cookie), and a search on the site uses
it. The API and the MCP tools stay in UTC, as the dates they answer are.

Worth doing if someone notices.
