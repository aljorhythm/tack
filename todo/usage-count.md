---
status: next
---

# How many people use it: a command that counts production's accounts, and the active ones

Nobody can say today whether anyone uses the deployed app. The most basic answer is the number of
accounts, so start there: `tack-usage` prints five numbers and a 14-day table from production.

-   **Accounts:** every row of the accounts table.
-   **New in 7 days,** and **new in 30 days:** by the date each account was created. A total alone
    only goes up, so it can't say whether anyone arrived lately.

-   **Active in 7 days,** and **active in 30 days:** accounts that saved a tack in that time.
    Signing up isn't using it; this says whether people come back and do the one thing the app is
    for. Count accounts, not actions, from what the database already records: no new tracking. The
    owner asked for it, 2027-01-01.

-   **Per day, for the last 14 days:** new accounts that day (daily new users) and active accounts
    that day (daily active users, DAU), one line a day. The 7-day and 30-day active numbers are the
    weekly and monthly active users (WAU, MAU). A daily count shows the shape a total hides: a jump
    after sharing something, a flat week. The owner asked for these, 2027-01-01.

Every account counts for now, tests and the owner's own included: leaving those out can come later.

-   **Read-only, counts only.** It reads production with the secrets the app already has for it,
    changes nothing, and never prints a name, an email or an id.
-   **Not yet:** what else they did, visitors who never signed up. Those are later questions, asked
    once this number is being read.
-   **Done when** the command prints the five numbers and the 14 days from production, and
    `development.md` lists it.
