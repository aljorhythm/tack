---
status: next
---

# How many people use it: a command that counts production's accounts

Nobody can say today whether anyone uses the deployed app. The most basic answer is the number of
accounts, so start there: `tack-usage` prints three numbers from production.

-   **Accounts:** every row of the accounts table.
-   **New in 7 days,** and **new in 30 days:** by the date each account was created. A total alone
    only goes up, so it can't say whether anyone arrived lately.

Every account counts for now, tests and the owner's own included: leaving those out can come later.

-   **Read-only, counts only.** It reads production with the secrets the app already has for it,
    changes nothing, and never prints a name, an email or an id.
-   **Not yet:** who came back, what they did, visitors who never signed up. Those are later
    questions, asked once this number is being read.
-   **Done when** the command prints the three numbers from production, and `development.md` lists
    it.
