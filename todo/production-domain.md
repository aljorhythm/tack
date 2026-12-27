---
status: next # now | next | later
owner: Choose the domain, and buy it
---

# tack on its own domain: buy one, and set it in Vercel

Production is https://tack.vercel.app, an address that is Vercel's. A product people sign up to,
connect Claude to and keep API keys for wants an address of its own: it stays the same if the host
ever changes, and directories, sign-in screens and docs show tack's name, not Vercel's.

**For the owner first:** which domain. Everything below waits on it.

**Slices, a PR each where there's code:**

1.  **Buy the domain.** Through the registrar's API if the account allows it (some buy only from
    prepaid credit, and only once the account's phone and email are verified), else by hand. The
    registrar's keys control every domain on the account: they stay with the owner, never in the
    app's secrets.
2.  **Add it to the Vercel project** (`vercel domains add <domain>`, or the project's Domains page)
    for production only, and write the DNS records Vercel names (an `A` or `ALIAS` at the root, a
    `CNAME` for `www` if it's wanted). Vercel issues the certificate once they resolve. Write down
    what was done in a `docs/` page: the records, where they live, how to check.
3.  **The address in the code and docs is one value.** `https://tack.vercel.app` is written out in
    about forty places: `lib/docs/api.ts` (`API_URL`), `lib/shared/error-message.ts`,
    `pages/docs.tsx`, `public/llms.txt`, `robots.txt` and `sitemap.xml`, `prod-deploy.yml`
    (`PROD_URL`), the tests that expect them, `CLAUDE.md`, `development.md` and
    `docs/google-sign-in.md`. Make the code read one constant first (no change in behaviour), then
    change it once.
4.  **Sign-in moves with the address** ([google-sign-in.md](../docs/google-sign-in.md)): Google's
    client takes the new redirect URL and authorised domain beside the old ones, the branding's home
    page and privacy policy links change, and `allowedHosts` in `lib/identity/auth.ts` gains the
    domain. Sessions don't carry over from the old address: people sign in again.
5.  **The old address keeps working.** `tack.vercel.app` redirects to the new domain, so saved
    links, API clients and Claude connectors added with the old URL aren't cut off. Check what a
    redirect does to each: a connector's sign-in is tied to the URL it was added with
    ([ADR 0004](../docs/adr/0004-tack-is-its-own-oauth-server.md)), and an API client may not follow
    a redirect on a `POST`. If either breaks, the old address goes on serving the API and only pages
    redirect.
6.  **Check production there:** the deploy's health check (`PROD_URL`), sign-in with Google, an API
    call with a key, and the connector added fresh in Claude.

**Done when** a person can sign up, tack a link, use the API and connect Claude at the new domain,
and the old address still gets them there.
