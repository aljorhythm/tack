---
status: next
---

# Unique indexes on account email and username

Nothing in the database stops two accounts sharing an email or a username: sign-up checks first
(`findAccountsByUsernameOrEmail`), but two requests at once can both pass the check. Add unique
indexes on `users.email` and `users.username` (and handle the duplicate-key error in sign-up). Check
prod for existing duplicates first, since the AND query before the `$or` fix let a taken username
with a new email (or the reverse) through; that cleanup is a prod write, so it's the user's call.
