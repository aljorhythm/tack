---
status: next # now | next | later
owner: Choose the domain, and buy it
---

# tack on its own domain: buy one, and set it in Railway

Production moves to Railway ([railway.md](../docs/railway.md)), at an address that is Railway's;
`https://tack.vercel.app`, still written in the docs and code, stops working. A product people sign
up to, connect Claude to and keep API keys for wants an address of its own: it stays the same if the
host ever changes, and directories, sign-in screens and docs show tack's name, not Vercel's.

**For the owner first:** which domain. Everything below waits on it.

**Slices, a PR each where there's code:**

1.  **Buy the domain.** Through the registrar's API if the account allows it (some buy only from
    prepaid credit, and only once the account's phone and email are verified), else by hand. The
    registrar's keys control every domain on the account: they stay with the owner, never in the
    app's secrets.
2.  **Add it to the Railway service** (Settings, Networking, Custom Domain) and write the DNS
    records Railway names (a `CNAME` and a `TXT`). Write down what was done in
    [railway.md](../docs/railway.md): the records, where they live, how to check. tack takes its
    allowed host from Railway's `RAILWAY_PUBLIC_DOMAIN`: check which of its addresses that names.
3.  **Done (2026-12-30): the address in the code and docs is one value,** `PUBLIC_URL` in
    `lib/shared/public-url.ts`, written out by hand only in `public/`'s three files. Was:
    `https://tack.vercel.app` is written out in about forty places: `lib/docs/api.ts` (`API_URL`),
    `lib/shared/error-message.ts`, `pages/docs.tsx`, `public/llms.txt`, `robots.txt` and
    `sitemap.xml`, the tests that expect them, `CLAUDE.md`, `development.md` and
    `docs/google-sign-in.md`. Make the code read one constant first (no change in behaviour), then
    change it once. **Don't wait for the domain:** do it with Railway's address as soon as there is
    one.
4.  **Sign-in moves with the address** ([google-sign-in.md](../docs/google-sign-in.md)): Google's
    client takes the new redirect URL and authorised domain beside the old ones, the branding's home
    page and privacy policy links change, and `allowedHosts` in `lib/identity/auth.ts` gains the
    domain. Sessions don't carry over from the old address: people sign in again.
5.  **Railway's address keeps working** beside the domain, for API clients and Claude connectors
    added with it: a connector's sign-in is tied to the URL it was added with
    ([ADR 0004](../docs/adr/0004-tack-is-its-own-oauth-server.md)).
6.  **Check production there:** the deploy's checks (the repo variable `PROD_URL`), sign-in with
    Google, an API call with a key, and the connector added fresh in Claude.

**Done when** a person can sign up, tack a link, use the API and connect Claude at the new domain,
and the old address still gets them there.
