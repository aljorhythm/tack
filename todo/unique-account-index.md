---
status: now
---

# Check prod and the previews for shared emails and usernames, so the unique indexes build

The app creates unique indexes on `users.email` and `users.username` when an instance starts
(`instrumentation.ts`). They are what stops two sign-ups at the same time from making two accounts
with one email or username: Better Auth checks first and then inserts, so without the index both get
through. If accounts already share an email or a username, MongoDB can't build that index: the app
logs `no unique index on users.<field>: accounts may already share one (DuplicateKey)` and carries
on without it.

main's runs have passed since 1285e8a (2026-12-19), concurrent sign-up tests included, which
suggests the indexes are now in place; the check below confirms it.

1. Once `db-check.yml` is on `main` (`db-check-workflow.md`), the user runs **database check**
   (Actions → "database check (read-only)" → Run workflow) with `production`. The previews use the
   same database until `previews-own-database.md` is done. It prints the indexes on `users` and the
   emails and usernames more than one account shares, as counts and account ids.
2. If both indexes show `unique` and nothing is shared: delete this file.
3. If accounts share one: deciding which keeps it (and what happens to the other's tacks) is a prod
   write, so it's the user's call, through a CI workflow on `main`. Shared ones left by main's test
   runs are test accounts; real ones are decided account by account.
