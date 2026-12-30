---
status: next
---

# A push that changes only docs or agent tooling doesn't deploy

`main.yml` now deploys every push to `main`. A push whose every changed file is documentation or
agent tooling (`skills-lock.json`, `skills/`, `.claude/`, `todo/`) changes nothing prod serves, but
it still copies the variables, rebuilds the image and switches prod over. The owner's rule,
2026-12-26: "skill updates also should not trigger deployment".

Before the move, a `paths` filter kept the workflow from starting for such a push. It went with the
old workflow.

-   **Do:** skip the `deploy` and `check` jobs when nothing served changed. devtools'
    `shared/change-scope.mts` decides it, as it does in two other apps: `--since-live <health URL>`
    asks what changed since the commit prod runs, not since the last push, so a skipped run never
    leaves an earlier commit undeployed. No answer from prod, or an unknown file: deploy. Copy the
    script as it is; don't write another.
-   **Not a `paths` filter alone:** it compares one push, so a code push cancelled by a docs push
    would stay undeployed (`cancel-in-progress` is on).
-   **Done when** a docs-only push to `main` shows the run skipping the deploy, and a code push
    after it deploys.
