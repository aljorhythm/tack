---
status: later
---

# Search beyond whole tags: titles, urls, partial words

Search beyond whole tags: match titles and urls, and partial words (`test` finds `testing`). Today
search matches whole tags only, so `Practical` or `test` find nothing. Double quotes are taken: in a
tag query (product.md, 2026-12-09) a quoted term is a literal tag, so this needs another marker
(e.g. `title:practical`).
