---
status: later
---

# Billing: plans with limits, the mechanism first

Decided (2026-12-23): tack has a free tier with limits, and paying lifts them. What matters first is
the general mechanism, so any limit can be added or changed without new plumbing; the first limit is
30 tacks on the free tier (at 30, adding is off; reading, searching, editing, deleting and exporting
keep working). Nothing is built yet: today every account is free with no limits.

The mechanism:

-   **Plans and their limits are data,** in one place:
    `{ free: { tacks: 30 }, paid: { tacks: null } }` (null: no limit). Adding a limit is a line
    there plus where it's checked; changing one is editing the number.
-   **Each account has a plan,** free unless the provider says otherwise. The plan is the only thing
    the provider changes.
-   **One explicit check where something is added:** `withinLimit(account, "tacks", usage)` called
    at the top of the handler, like `withUser(scope)` (no middleware). Refused with one shape for
    every limit: a status (402) and `{ error, limit, used, upgrade }`, so the add box, the API and
    agents all say the same thing.
-   **Usage is counted, not stored** where a count is cheap (tacks: a count by `userId`, with an
    index); a counter only for limits over time (API calls a day), if any come.
-   **Settings shows** the plan, each limit with its usage, and the way to pay or manage it.
-   **The provider** (Stripe Checkout and its customer portal, so card details never touch tack, or
    a merchant of record such as Paddle or Lemon Squeezy that also handles sales tax) sends
    webhooks: verified, idempotent, and only ever setting an account's plan. Its keys live in
    Doppler (`tack-secrets`). A test double stands in for it in the tests (no internet in tests).

To decide when it's picked up: the provider; the paid plan's price and period; whether importing
counts against the tack limit (it adds tacks, so probably, up to the limit); and accounts already
over a limit when it starts (the main account has thousands of tacks: kept, never deleted; adding
off until it pays, a grace period, or existing accounts exempt).
