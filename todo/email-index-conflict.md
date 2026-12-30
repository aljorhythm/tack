---
status: next # now | next | later
owner: Run the database check (it prints index names)
---

# Prod logs "no unique index on users.email" at every start

Since prod moved to Railway (2026-12-30), each start logs
`no unique index on users.email: accounts may already share one (IndexOptionsConflict)`, from
`createAccountIndexes` (`lib/accounts/account-repository.ts`). That code isn't about duplicates:
MongoDB says it when an index on `{email: 1}` already exists under another name or with other
options. Better Auth makes its own unique one, `users_email_uidx`, and logged nothing on prod, so
emails are likely unique already and only tack's name for the same index collides. `username` has no
such line.

1.  **Owner:** run the database check, which prints index names only:
    `gh workflow run db-check.yml --repo aljorhythm/tack`.
2.  **Agent:** if `users_email_uidx` is there and unique, make `createAccountIndexes` accept an
    existing unique index on the field (or drop tack's own and keep Better Auth's), with a unit test
    for IndexOptionsConflict. If no unique index on `email` exists, find out why before changing
    anything: a prod write is the owner's call.

**Done when** a start logs no "no unique index" line.

The preview database (Doppler `tack/stg`'s `MONGODB_URI`) does hold accounts that share an email and
a username: prod used it by mistake for its first hour on Railway. That's test data: no work item.
