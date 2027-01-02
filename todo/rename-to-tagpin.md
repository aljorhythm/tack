---
status: now # now | next | later
owner: Approve each account's rename (step 6), in your browser
---

# Rename tack to tagpin

"tack" said aloud sounds like "tech", so it's hard to pass on by word of mouth, and it's a common
word: every ending worth having is taken. The product is renamed before more people connect to it.
This item is the name and the order of the rename. The choose-domain item in
[PR #307](https://github.com/aljorhythm/tack/pull/307) asked only for a domain; this replaces that
question with a new name.

## Why tagpin

It says what the product does (tag a link, pin it), is easy to say and spell, and doesn't sound like
"tech".

-   **Domains, checked with Porkbun's API on 2027-01-02:**
    -   `tagpin.app` was free (bought since): $10.81 the first year, then $14.93 a year.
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

## Decided (the owner, 2027-01-02)

1.  **The name:** tagpin.
2.  **The domain:** `tagpin.app`. It's https-only, which suits the host.
3.  **A saved link is "a pin"** in the words people and agents read: you pin a link, and have pins.
    The names in the code, the routes (`/api/tack`), the MCP tools (`search_tacks`, `add_tack`) and
    the data (the `tacks` collection) stay. Renaming those breaks every API client and connected
    agent, and migrates data for no one's gain.

## The order

Each step is a PR or an owner action. The earlier ones are what people see or what's hard to undo.

1.  **Done (2027-01-02): buy the domain.** `tagpin.app` is on the owner's Porkbun account, paid
    until 2028-01-02, with auto-renew on.
2.  **Done: rename what people see.** Pages, messages, the API's descriptions, what the MCP server
    and the skill say, and `public/`. The skill is at `/.well-known/agent-skills/tagpin/SKILL.md`,
    and its old address answers too. Still tack on purpose: routes, scopes, tool names,
    `TACK_TOKEN`, keys' `tack_` prefix, the downloaded file's `tacks` field and the `/docs#tacking`
    link, which people already use; and the address and the GitHub links, until steps 3 and 6.
3.  **Done (2027-01-02): production is at tagpin.app.** Each step is in
    [railway.md](../docs/railway.md). The owner signed in there with Google. Claude and an API key
    at the new address are the owner's to try:
    [after-the-move-to-railway.md](after-the-move-to-railway.md).
4.  **Done: the docs,** with the decision in [product.md](../product.md). The ADRs and older
    decisions keep the name that was true then.
5.  **Done: the developer tools.** The commands are `tagpin-*`, and each still answers to its
    `tack-*` name (`commands.sh`, last section). The skills, the pm2 name, the package and CI's
    image are tagpin too. Still tack: what step 6 renames, and the database names.
6.  **The accounts, each the owner's to approve:**
    -   **Done (2027-01-02): the GitHub repo** is `aljorhythm/tagpin`. GitHub redirects the old URLs
        and clones. In a checkout: `git remote set-url origin git@github.com:aljorhythm/tagpin.git`.
    -   The Doppler project `tack`, and the CI service token that reads it.
    -   **Done (2027-01-02): the Railway project's and service's names.** `main.yml` names the
        service by its id.
    -   **The old address, `tack-production.up.railway.app`,** isn't needed any more (the owner,
        2027-01-02), and sign-in no longer answers there. Left: delete it in Railway, then its
        redirect url and authorised domain at Google.
    -   **Done (2027-01-02): the Google OAuth client's name.**
7.  **Outside this repo, as PRs there:**
    -   Playbook: `prefix: "tagpin"` for this app in `conform.config.ts`, in the PR that moves its
        pin past step 5, and `tagpin-install` in `remote-dev/apps.txt`. Then remove the old command
        names here.
    -   aljorhythm-playbook: the submodule's name and path, the README (about 170 mentions),
        `conform.config.ts`, `rc-master.sh` and `remote-dev/apps.txt`, and its CI.
    -   devtools: `shared/doppler.mts` and `shared/post-merge.mts` name the Doppler project, and a
        few skills use tack as an example.
    -   The server and laptop checkouts (`~/tack`), and the Remote Control session's name.
    -   Leave citations like "tack #79" in other repos: they point at history, which GitHub
        redirects.
8.  **The Chrome extension,** its own item, is listed under the new name from the start.

**Done when** people see tagpin everywhere, it answers at its domain, and the developer tools and
accounts carry the new name.
