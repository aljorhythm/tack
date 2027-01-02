---
status: next
owner: Decide whether the empty tag is removed from the prod tacks, and run the one-off workflow
---

# Remove the empty tag from the prod tack that has it

Two tacks in prod have an empty tag `""` (database check, 2026-12-20; the data review of 2026-12-06
found one). The check of 2027-01-02 counted one. If the count rises again, find out how: the
empty-tag fix should have stopped new ones. Remove it (`$pull: {tags: ""}`) from CI, not locally: a
one-off workflow on `main` that the user runs. The `database check` workflow
(`.github/workflows/db-check.yml`) counts them before and after. It's a prod write, so the user
decides.
