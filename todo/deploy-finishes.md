---
status: next # now | next | later
---

# A deploy that has started on `main` finishes: a newer push waits

`main.yml` has `concurrency: { group: main, cancel-in-progress: true }`, so a newer push cancels the
run in progress, deploy included. A deploy cut off midway can leave Railway's variables copied but
the new build not started, and the run reads as cancelled with no word on how far it got.

-   **What to change:** `cancel-in-progress: false` on the group that covers the deploy. A newer
    push then waits, and GitHub keeps only the newest waiting run, which holds everything merged
    before it. Deploys still finish in order.
-   **Keep cancelling on pull requests:** `pr.yml` cancels superseded runs there, and that stays.
-   **Check first:** whether cancelling the tests on `main` (not the deploy) was wanted for speed.
    If so, give the deploy job a group of its own with nothing cancelled, and leave the tests' group
    as it is.

The owner's other apps already wait on `main`, and kept that on purpose on 2027-01-02: it is the
simple way to never deploy out of order.

**Done when** a push to `main` while a deploy runs leaves that deploy to finish, shown by two pushes
in a row, and `development.md` or `docs/railway.md` says so.
