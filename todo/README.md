# Work items

Goal: re-enable the development loop, with AI in the loop, and bring outdated things up to date.

One file per item, so PRs never conflict over a shared list:

```markdown
---
status: next # now | next | later
---

# A one-line title

The details: what, why, what's known so far.
```

-   **See the list:** `tagpin-todo` (grouped by status). `tagpin-todo done` lists finished items
    from git history, with the commit that finished each.
-   **Add an item:** a new file, named for the item in kebab-case.
-   **Finish an item:** delete its file in the PR that finishes it. There is no Done list: git
    history is the record.
-   **Reprioritise:** change `status:`.
