---
status: now # now | next | later
owner: Run the database check, then decide what to do with the duplicates
---

# Prod's accounts share emails and usernames, so their unique indexes are missing

The first deploy on Railway (2026-12-30) logged that MongoDB couldn't build the unique indexes on
`users.email` and `users.username`, tack's (`email_1`, `username_1`) or Better Auth's
(`users_email_uidx`, `users_username_uidx`): the collection already holds duplicates. In December
both were confirmed in place ([ADR 0003](../docs/adr/0003-previews-use-their-own-database.md)), so
duplicates came in since, or an index was dropped. Until they're gone, nothing stops two accounts
sharing an email or a username.

1.  **Owner:** run the database check, which prints index names and counts only:
    `gh workflow run db-check.yml --repo aljorhythm/tack`.
2.  **Agent:** if it doesn't say how many accounts share each value, extend `scripts/db-check.mjs`
    to count them (counts and ids only: its logs are public).
3.  **Owner decides** which account of each pair stays. A prod write goes through a workflow on
    `main` that the owner runs.

**Done when** the deploy's log has no "no unique index" line.
