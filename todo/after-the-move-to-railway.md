---
status: next # now | next | later
owner: Try prod as a user, reconnect Claude to the new address, and clear Vercel's leftovers
---

# After the move to Railway: what only the owner can finish

tack has run on Railway since 2026-12-30, at https://tack-production.up.railway.app
([railway.md](../docs/railway.md)). The move itself is done: `main.yml` deploys there and passes,
the owner has signed in, and the docs name the new address. These are left, and each needs the
owner's own logins. An agent gives the command or the page, and never asks for a value, prints one,
or runs a command that reads Doppler `tack/prd`.

-   **Try it as a user:** open your profile, save a tack, and use "Log in on another device".
-   **Reconnect Claude** at `https://tack-production.up.railway.app/api/mcp`, and replace the
    address in anything that uses an API key. A Claude session's tack connector still answered 402
    on 2027-01-01, as the old address does.
-   **An email alert** on the Railway workspace's Usage page ([cost](../docs/railway.md#cost)).
-   **Run the database check once more:** `gh workflow run db-check.yml --repo aljorhythm/tack`. It
    last ran on 2026-12-30 at 09:41 UTC, which may have been before it read `MONGODB_URI` from
    Doppler.
-   **Delete `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`** from Doppler `tack/prd`.
-   **Keep Vercel's Atlas integration,** and so the Vercel project, until Atlas's Network Access has
    a `0.0.0.0/0` entry of its own: the one there is the integration's, and Railway reaches the
    database through it ([railway.md](../docs/railway.md#moving-from-vercel-once)).

**Worth doing, by an agent:** make `image` a required check on `main` beside `checks` and `scope`
(still only those two on 2027-01-01). It builds Railway's image and runs a deploy's checks in it on
every PR. A repo setting, so it needs the owner's yes.

**Done when** each line above is ticked off here in a PR, or said not to be wanted.
