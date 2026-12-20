---
status: now
---

# Check prod for shared emails and usernames, so the unique indexes build

The app creates unique indexes on `users.email` and `users.username` when an instance starts
(`instrumentation.ts`). They are what stops two sign-ups at the same time from making two accounts
with one email or username: Better Auth checks first and then inserts, so without the index both get
through. If accounts already share an email or a username, MongoDB can't build that index: the app
logs `no unique index on users.<field>: accounts may already share one (DuplicateKey)` and carries
on without it.

Prod's are probably missing: on 2026-12-20 main's concurrent sign-up tests failed against a preview,
which used prod's database until then
([ADR 0003](../docs/adr/0003-previews-use-their-own-database.md)).

1. The user runs **database check** (Actions → "database check (read-only)" → Run workflow; added by
   `.github/workflows/db-check.yml` in its own PR).
2. If both indexes show `unique` and nothing is shared: delete this file.
3. If accounts share one: deciding which keeps it (and what happens to the other's tacks) is a prod
   write, so it's the user's call, through a CI workflow on `main`. Most are test accounts left by
   main's runs, which can be cleared at the same time; real ones are decided account by account.
