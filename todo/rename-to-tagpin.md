---
status: next # now | next | later
owner: Confirm the name and the domain, then approve the purchase
---

# Rename tack to tagpin

"tack" said aloud sounds like "tech", so it's hard to pass on by word of mouth, and it's a common
word: every ending worth having is taken. The owner is considering renaming the product before more
people connect to it. This item is the name and the order of the rename. The choose-domain item in
[PR #307](https://github.com/aljorhythm/tack/pull/307) asked only for a domain; this replaces that
question with a new name.

## Why tagpin

It says what the product does (tag a link, pin it), is easy to say and spell, and doesn't sound like
"tech".

-   **Domains, checked with Porkbun's API on 2027-01-02:**
    -   `tagpin.app` is free: $10.81 the first year, then $14.93 a year.
    -   `tagpin.dev` is free: $10.81 the first year, then $12.87 a year.
    -   `tagpin.com` is taken.
-   **Who else uses it, searched on 2027-01-02:** no app, extension or trademark named tagpin.
    -   The name is free on npm, and there's no `tagpin` account on GitHub.
    -   Near names: a Shopify marketing developer called TagNpin, and a Chrome extension called
        TagPilot.
-   **Against it:** two syllables, where one was preferred, and "pin" brings Pinterest to mind.
-   **Turned down,** so they aren't checked again:
    -   Taken on every ending worth having: `tack` itself, `tacky`, `pinit`, `tagit`, `nailit` (only
        `.dev` free, and the name belongs to nail-polish apps), and short words like trove, nook,
        stash, keep and clip. Latin words (nota, titulus, tessera, nex, lux) and made-up names were
        all taken too.
    -   Free, but not chosen: `tacklinks.com` ($11.81 a year) kept the "tech" sound; `tack.link` is
        a premium name at $257.06 a year.
    -   `pinit` is also Pinterest's old button. `tagit` is already the name of a Chrome bookmarks
        extension.

## Decide first (the owner)

1.  **The name:** tagpin, or another.
2.  **The domain:** `tagpin.app` or `tagpin.dev`. Both are https-only, which suits the host.
3.  **Is a saved link still "a tack"?** It is now, in the UI, the API (`/api/tack`), the MCP tools
    (`search_tacks`, `add_tack`) and the data (the `tacks` collection). A "pin" fits the new name.
    Recommended: change the words people see, and keep the names in the code, the routes and the
    data. Renaming those breaks every API client and connected agent, and migrates data for no one's
    gain.

## The order

Each step is a PR or an owner action. The earlier ones are what people see or what's hard to undo.

1.  **Buy the domain** (the owner approves; the Porkbun account has prepaid credit). It's cheap, and
    it secures the name. Slice 1 of [production-domain.md](production-domain.md).
2.  **Rename what people see, in one PR:**
    -   The app's words in `components/`, `pages/` and `lib/page-content/`: the navbar's "tack"
        button, page titles, empty states, error messages ("Something broke in tack").
    -   What agents see: the MCP server's `name` and `INSTRUCTIONS` in `lib/app/mcp.ts`, the OAuth
        consent's `resource_name` in `lib/identity/connected-app.ts`, the skill at `/api/skill/tack`
        and `lib/docs/` (keep the old route working beside the new one).
    -   `public/`: `llms.txt`, `robots.txt`, `sitemap.xml`, and the icons if they show the name.
    -   The tests that expect those words.
3.  **Move production to the domain:** the rest of [production-domain.md](production-domain.md):
    DNS, Railway's custom domain, `PUBLIC_URL`, Google sign-in's redirect and branding (the consent
    screen shows the app's name), and production checked there. Railway's address keeps working for
    connectors added with it.
4.  **The docs:** `README.md`, `product.md` (a decision: the rename and why), `CLAUDE.md`,
    `development.md`, `CONTRIBUTING.md`, `docs/`. Leave the ADRs and other records as they are: they
    describe what was true then.
5.  **The developer tools, in one PR:** `package.json`'s name, `commands.sh`'s `tack-*` functions,
    the `tack-secrets`, `tack-preview` and `tack-tdd` skills, `.githooks`, the CI workflows,
    `Dockerfile` and `ecosystem.config.cjs`.
6.  **The accounts, each the owner's to approve:**
    -   The GitHub repo, `aljorhythm/tack` to `aljorhythm/tagpin`. GitHub redirects the old URLs and
        clones.
    -   The Doppler project `tack`, and the CI service token that reads it.
    -   The Railway project and service names. The `tack-production.up.railway.app` address can
        stay.
    -   The Google OAuth client's name.
7.  **Outside this repo, as PRs there:**
    -   aljorhythm-playbook: the submodule's name and path, the README (about 170 mentions),
        `conform.config.ts`, `rc-master.sh` and `remote-dev/apps.txt`, and its CI.
    -   devtools: `shared/doppler.mts` and `shared/post-merge.mts` name the Doppler project, and a
        few skills use tack as an example.
    -   The server and laptop checkouts (`~/tack`), and the Remote Control session's name.
    -   Leave citations like "tack #79" in other repos: they point at history, which GitHub
        redirects.
8.  **The Chrome extension,** its own item, is listed under the new name from the start.

**Done when** people see tagpin everywhere, it answers at its domain, the old address still gets
them there, and the developer tools and accounts carry the new name.
