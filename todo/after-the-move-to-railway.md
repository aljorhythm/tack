---
status: next # now | next | later
owner: Connect Claude at tagpin.app, clear Vercel's leftovers
---

# After the move to Railway: what only the owner can finish

tack has run on Railway since 2026-12-30, and at https://tagpin.app since 2027-01-02
([railway.md](../docs/railway.md)). The move itself is done: `main.yml` deploys there and passes,
the owner has signed in, and the docs name the new address. These are left, and each needs the
owner's own logins. An agent gives the command or the page, and never asks for a value, prints one,
or runs a command that reads Doppler `tagpin/prd`.

-   **Try it as a user:** open your profile, save a tack, and use "Log in on another device".
-   **Connect Claude** at `https://tagpin.app/api/mcp`, and use `https://tagpin.app` in anything
    that uses an API key. The owner has signed in there with Google (2027-01-02); these two aren't
    tried yet. A Claude session's tack connector still answered 402 on 2027-01-01, as the old
    address does.
-   **An email alert** on the Railway workspace's Usage page ([cost](../docs/railway.md#cost)).
-   **Delete `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`** from Doppler `tagpin/prd`.
-   **Remove Vercel's old address at Google:** `https://tack.vercel.app/api/auth/callback/google` in
    the [client](https://console.cloud.google.com/auth/clients?project=aljorhythm-tack), then
    `tack.vercel.app` in Branding's authorised domains. Nothing is served there: it answered 402 on
    2027-01-02.
-   **Keep Vercel's Atlas integration,** and so the Vercel project, until Atlas's Network Access has
    a `0.0.0.0/0` entry of its own: the one there is the integration's, and Railway reaches the
    database through it ([railway.md](../docs/railway.md#moving-from-vercel-once)).

**Done when** each line above is ticked off here in a PR, or said not to be wanted.
