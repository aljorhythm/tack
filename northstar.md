# North star: tack

First draft, 2027-01-02, for the owner to correct: what this repo is for, and what comes first.
Every session reads it. This file is the repo's own: change it here, by a PR, when the direction
changes.

## The goal

-   **For whom, and what they get:** a person finds again what they saved.
-   **Used:** accounts that saved a tack this week.
-   **Money is a goal:** a free tier with limits, and paying lifts them (decided 2026-12-23). Paying
    accounts are the second number, after use. Nothing is built, and the price is the owner's.
-   **Not:** tacks in total, or sign-ups that never save one.

## How to work toward it

-   **In small steps.** Each is one change a person can review in one sitting, and useful merged by
    itself.
-   **Leanly.** Take the smallest step that could move the number before a larger one that surely
    would.
-   **Measure before building more.** After a step ships, look at the number. If it did not move, do
    not build the next layer on it.
-   **Nothing ahead of need.** No dashboard, queue, vendor or abstraction until something concrete
    calls for it.
-   **It need not be a work item.** Research, using the app as its users would and writing up what
    got in the way, or reading what users said all count, when they point here.

## What comes first

In order. An item leaves this list when its file is deleted; whoever finishes one promotes the next.

1. [Rename tack to tagpin](todo/rename-to-tagpin.md): the name people will be told. The owner's.
2. [tack on its own domain](todo/production-domain.md): an address that stays, before more people
   connect.
3. [UI review: what to fix, worst first](todo/ui-review.md): what gets in a new person's way.
4. [A Chrome extension: tack the page you're on](todo/chrome-extension.md): saving where people
   already are.
5. [Billing: plans with limits](todo/billing.md): the path to a first payment. Waits on the owner's
   price.
