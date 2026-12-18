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

main's API tests against the Vercel preview make 3 accounts with one email, which suggests the
previews' database has no unique index, likely because earlier runs already left duplicates.

1. After this is on `main`, the user runs **database check** (Actions → "database check (read-only)"
   → Run workflow) with `preview`, then with `production`. It prints the indexes on `users` and the
   emails and usernames more than one account shares, as counts and account ids.
2. If both indexes show `unique` and nothing is shared: delete this file and
   `main-deploy-failing.md` once main's run passes.
3. If accounts share one: deciding which keeps it (and what happens to the other's tacks) is a
   database write, so it's the user's call. On the previews' database (test accounts only) deleting
   the extra test accounts is likely fine; on prod, decide account by account.

Also for the user: limit Doppler `tack/prd` to the CI service token, so a local Doppler login can't
read it.
