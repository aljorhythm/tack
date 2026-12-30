---
status: next
---

# `main` runs the tests again, before it deploys

Since the move to Railway ([ADR 0005](../docs/adr/0005-lean-deploys-on-railway.md)), `main.yml`
repeats none of a PR's tests: it deploys the push and checks tack at its public address. The owner's
rule, 2026-12-30: "main must always be GREEN", and "generally main should run ALL".

A PR's checks pass on the PR merged with `main` as it was when they ran. Two PRs that each pass can
break `main` together, and nothing runs the tests again when `main` moves. Today that break would
deploy.

-   **Do:** on a push to `main` that changes code, run what `pr.yml`'s `checks` job runs
    (`tack-format-check`, `tack-check`, `tack-e2e`) before the deploy, and deploy only when it
    passes.
-   **One definition:** the PR run and the `main` run call the same steps (a reusable workflow, or a
    composite action), not two copies.
-   **A docs-only push still skips:** `main.yml` already decides that against the commit prod runs.
    The same answer skips the tests.
-   **Cost:** tack is public, so the minutes are free. A deploy starts a few minutes later.
-   **Update ADR 0005,** which says the merge repeats none of the tests.
-   **Done when** a code push to `main` shows the tests passing before the deploy starts, and a push
    with a failing test doesn't deploy.
