---
status: next
---

# Bug: an empty tag can be saved

Bug: an empty tag can be saved: a double space between tags (`url #a`) splits into `""`, and
`sanitizeTag("")` keeps it. Filter empty tags when adding and editing (import already does). One
tack in the prod data has one (data review 2026-12-06). Also `sanitizeTag("#")` returns `"#"`
(all-`#` input: `findIndex` gives -1 and `slice(-1)` keeps the last `#`), so `url #` saves a tag
`#`. The navbar's pill input already ignores both (found writing its tests)
