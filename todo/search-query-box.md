---
status: now
---

# Search box: a text field for tag queries, with a preview of what it means

The server understands `(a | b) c -later` (see product.md, 2026-12-09), but the navbar's search mode
is a row of tag pills, which can only mean "all of these". Make it a text field with tag
autocomplete, and show the parsed query under it as pills and groups (from `parseTagQuery` and
`tagQueryText` in `lib/tacks/tag-query.ts`), so grouping and typos are visible. Keep the url as
`?query=<text>`.
