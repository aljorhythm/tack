---
status: next
---

# Decide what the pre-push hook runs

Pre-push hook: runs external tests (real websites), a build and the full E2E suite, so a push takes
8+ min and can flake. Decide what belongs in it (e.g. `tack-check` + build) vs CI. Note
`tack-install` turns hooks on (`core.hooksPath`), and git worktrees share that setting, so agents
running setup turn them on for every checkout
