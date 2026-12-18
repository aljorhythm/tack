---
status: next
---

# Remove the empty tag from the one prod tack that has it

One tack in the prod data has an empty tag `""` (data review 2026-12-06), saved before the empty-tag
fix. Remove it (`$pull: {tags: ""}`) from CI, not locally: a one-off workflow on `main` that the
user runs, after the `database check` workflow (`.github/workflows/db-check.yml`) confirms the
count. It's a prod write, so the user decides.
