---
status: later
owner: Decide the paid plan's price and period, and sign up with the payment provider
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
-   **The provider** sends webhooks: verified, idempotent, and only ever setting an account's plan.
    Payment is on the provider's pages (Checkout, and its customer portal to cancel or change card),
    so card details never touch tack. Its keys live in Doppler (`tagpin-secrets`). A test double
    stands in for it in the tests (no internet in tests).

**Provider: Stripe, with Managed Payments** (researched 2026-12-23, not yet signed up). Managed
Payments makes Stripe the merchant of record: it collects and files sales tax and VAT in every
country, which a one-person app can't keep up with by hand. It works with Checkout and Payment
Links, which is all tack needs. tack's business location is on Stripe's supported list (checked
2026-12-23); Stripe still reviews each account. Fees, from third-party comparisons (check
[Stripe's pricing](https://stripe.com/pricing) when signing up): about 3.5% on top of 2.9% + 30¢ for
a US card, so about 6.4% + 30¢, and maybe 0.7% for Billing on subscriptions.

Considered:

-   **Stripe without Managed Payments:** about 2.9% + 30¢ plus Billing and Stripe Tax, but tack
    registers and files tax itself in each country it sells to.
-   **Polar** (merchant of record): 5% + 50¢ on its free plan, lower on paid plans; an official
    Better Auth plugin. Smaller, and changed its pricing in May 2026.
-   **Paddle** (merchant of record): 5% + 50¢; prices under $10 may need custom terms.
-   **Lemon Squeezy:** closed to new sellers on 2026-11-16 and stops payments on 2027-03-31; its
    sellers are moving to Stripe Managed Payments.
-   **Better Auth's Stripe plugin** can hold limits on plans; tack keeps its own `withinLimit` (one
    explicit check), and may use the plugin only for checkout and webhooks if it fits.

The fixed 30¢ is a large share of a small price: on $3 a month the fees are about 16%. A yearly
price, or about $5 a month, keeps them under 10%.

To decide when it's picked up: the paid plan's price and period; whether importing counts against
the tack limit (it adds tacks, so probably, up to the limit); and accounts already over a limit when
it starts (the main account has thousands of tacks: kept, never deleted; adding off until it pays, a
grace period, or existing accounts exempt).
