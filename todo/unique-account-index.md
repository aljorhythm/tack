---
status: next
---

# Remove duplicate accounts in prod so the unique indexes build

The app creates unique indexes on `users.email` and `users.username` when it first uses the users
collection (`lib/accounts/account-repository.ts`), and sign-up answers "already taken" when the
index stops a second sign-up at the same time. If prod already has accounts sharing an email or a
username (the AND query before the `$or` fix let a taken username with a new email, or the reverse,
through), MongoDB can't build that index: the app logs
`no unique index on users.<field>: accounts may already share one (DuplicateKey)` and carries on
without it, so the race stays open for that field.

Check prod for duplicates through the `prod-check-workflow`, not from a local machine. It runs this
read-only query and prints only the counts and account ids, never the emails or usernames:

```js
db.users.aggregate([
    {
        $facet: {
            email: [
                { $group: { _id: "$email", count: { $sum: 1 }, ids: { $push: "$_id" } } },
                { $match: { count: { $gt: 1 } } },
            ],
            username: [
                { $group: { _id: "$username", count: { $sum: 1 }, ids: { $push: "$_id" } } },
                { $match: { count: { $gt: 1 } } },
            ],
        },
    },
]);
```

If both lists are empty, the indexes build on the next deploy: the workflow's index list should show
`email_1` and `username_1` with `unique: true`; then delete this file. If not, deciding which
account keeps the email or username (and what happens to the other's tacks) is a prod write, so it's
the user's call.
