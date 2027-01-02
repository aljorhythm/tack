---
status: later
---

# Clear what the rename and merged work left on the owner's laptop

Nothing here affects production. Look at each before removing it, and keep anything with work that
isn't on `main`.

-   **A stopped pm2 app under the old name:** `npx pm2@7.1.2 delete tack-app`. It's `tagpin-app`
    now.
-   **Merged branches and old worktrees:** on 2027-01-02, about 50 local branches whose remote
    branch is gone, and five worktrees in `.claude/worktrees/`. The `clean-up` skill reports which
    are provably finished, and removes only those.
-   **The folder is still `~/tack`,** with `~/tagpin` linking to it, so both paths work. Rename it
    only with no session open in it: Claude keeps a folder's sessions and memory under its path.

**Done when** the first two are gone, and the folder is renamed or said to stay.
