# 0001. Record architecture decisions

-   **Status:** Proposed
-   **Date:** 2026-12-20

## Context

tack's technical choices (Next.js with the pages router, MongoDB, Vercel, how CI deploys) live in
`development.md`, `todo/` and PR descriptions. Those say what we do, not why, or what else was
considered. Product decisions already have their own record, [product.md](../../product.md).

The [playbook](https://github.com/aljorhythm/aljorhythm-playbook) asks every project for decision
records in `docs/adr/`, and sedapp and yat6-me keep them in the same form.

## Decision

-   Record each significant technical decision in `docs/adr/`, one file each, in Nygard's format:
    Context, Decision, Consequences.
-   Name files by number, `NNNN-title.md`, from [template.md](template.md), as sedapp and yat6-me
    do.
-   A record starts as **Proposed** and is marked **Accepted** once agreed. An accepted record is
    never rewritten: a new record supersedes it.
-   [README.md](README.md) is the index.
-   Product decisions stay in `product.md`.

## Consequences

-   The reasons for a choice, and the alternatives turned down, stay findable after the PR that made
    it.
-   Earlier decisions aren't recorded yet. Write one when a choice is revisited, rather than all at
    once.
-   Changing a decision costs a new record instead of an edit.
