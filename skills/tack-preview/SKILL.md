---
name: tack-preview
description:
    Run tack locally with demo data and take desktop and phone screenshots to see what a change
    looks like, then upload them as PR evidence. Use when asked to run, serve, preview, open or
    screenshot the app, to check what a UI change looks like, or to add screenshots to a PR.
---

# tack preview — run the app, look at it, show it

Tests prove behaviour; screenshots show what a user sees. Look at the app after any change to a page
or component, and put the screenshots in the PR.

## Steps

1. **Start the app in the background** with a local database (the `tack-*` commands come from
   sourcing `commands.sh`; in a tool shell: `source commands.sh && tack-start`):

    ```bash
    tack-start            # production build + local MongoDB → http://localhost:3100 (what users get)
    tack-dev              # dev server; faster to restart, but each page compiles on first visit
    PORT=3200 tack-start  # if 3100 is taken
    ```

2. **Wait until it's healthy:**

    ```bash
    for i in $(seq 1 90); do curl -sf localhost:3100/api/health | grep -q OK && break; sleep 2; done
    curl -s localhost:3100/api/health    # {"mongodb":"OK"}
    ```

3. **Seed the demo user:** `tack-seed`. It signs up `demo` (email `demo@example.com`, password
   `DemoPass123`; the login form takes the email, not the username) and imports the 30 tacks in
   `scripts/demo-tacks.json` through the app's own import, so titles and dates are realistic and no
   website is fetched. Running it again imports only tacks it hasn't got yet. Add tacks to that file
   when a change needs different data (e.g. many tags, a long url).
4. **Hand the user a login link, not credentials,** whenever you give them a running preview:
   `PORT=<port> tack-open` (or `tack-open https://<preview>.vercel.app`) logs in as demo through the
   app's own API, makes a "Log in on another device" link and prints it. Give the user that link:
   they open it in their own browser (not an editor's built-in one, which drops the cookie) and
   click "Log in as @demo". It works once and expires in 10 minutes; run `tack-open` again for a new
   one. It refuses prod, and on a preview it only logs in (seed the preview's demo user first).
5. **Take the screenshots:**

    ```bash
    tack-screenshot                          # /profile/demo and /explore → screenshots/*-desktop.png, *-phone.png
    tack-screenshot /tacks/search?query=testing
    tack-screenshot http://localhost:3200 /profile/demo
    ```

    They are taken logged in as `demo`, at 1280×800 and Pixel 5 width, full page.

6. **Look at them** (open each PNG) and check:
    - The newest tack is first.
    - Owner-only controls (edit tags, delete, export, import) show on demo's own profile.
    - Titles, urls and tags read well; a tack without a title still shows its url.
    - At phone width nothing scrolls sideways and nothing overlaps.
    - Whatever the change was meant to do.
7. **Report** what you saw, including anything odd, even if it's unrelated to the change: it may be
   a bug (that's how imported tacks showing oldest first was found).
8. **Stop the server** when done, unless the user wants it: stop only the one you started, by its
   port (`pkill -TERM -f 'with-dev-db.mjs next start -p 3100'`), never every tack server: other
   agents and worktrees run their own.

## Screenshots belong in the PR

**Every PR that changes what the app shows includes desktop and phone screenshots in its
description.**

1. With the app running, run `tack-evidence [path ...]` (default `/profile/demo` and `/explore`). It
   seeds, takes the screenshots, uploads them to Cloudinary in signed mode (keys from Doppler
   `tack/dev`, which references `shared`, through `doppler run`), and prints Markdown image tags.
2. Put them in the PR body under a `## Screenshots` heading, each tag on its own line (not in a
   table or list, where they don't render):

    ```bash
    gh pr view <n> --json body -q .body > body.md     # add the section, then:
    gh pr edit <n> --body-file body.md
    ```

3. Open the PR and check that the images render.

**Demo data only on Cloudinary.** Its images are public to anyone with the link, so never upload a
screenshot of a real account or the deployed app; the scripts refuse any host but `localhost`.
Screenshots of the deployed app for debugging or observing it are fine; they stay private (local, or
CI's test-results artifact). If `tack-secrets-check` reports missing keys (or Doppler isn't logged
in), say so in the PR and ask for them; don't leave the section out silently.

## Pages

| Path                    | What                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `/`                     | Home                                                                                          |
| `/profile/<username>`   | A user's tacks; `?query=tag1 tag2` filters by tags                                            |
| `/tacks/search?query=…` | Search my tacks                                                                               |
| `/explore`              | My tags with counts                                                                           |
| `/login`, `/signup`     | Auth (screenshot logged out: use a browser context without the cookie, e.g. `playwright-cli`) |
| `/api/health`           | `{"mongodb":"OK"}`                                                                            |
