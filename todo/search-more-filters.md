---
status: next
---

# More filters in the search bar: untagged, when, from site, words

Filters beside the tag pills, in the same bar and with the same look (a pill you can remove):

-   **untagged:** tacks with no tags, to tidy up
-   **saved when:** this week, this month, a date range
-   **from site:** everything from one domain (e.g. martinfowler.com)
-   **words:** match titles and urls, and partial words (`test` finds `testing`); today search
    matches whole tags only, so `Practical` or `test` find nothing

Double quotes are taken (a quoted term is a literal tag, product.md 2026-12-09), so typed forms need
another marker (e.g. `title:practical`, `site:martinfowler.com`). Replaces the old
search-titles-urls-partial item.
