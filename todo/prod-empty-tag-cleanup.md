---
status: next
---

# Remove the empty tag from the one prod tack that has it

One tack in the prod data has an empty tag `""` (data review 2026-12-06), saved before the empty-tag
fix. Remove it (`$pull: {tags: ""}`) once `MONGODB_URI` is in Doppler `tack/prd`.
