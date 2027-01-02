---
name: tagpin-preview
description:
    Run tagpin locally with demo data and take desktop and phone screenshots to see what a change
    looks like, then attach them to the PR as evidence. Use when asked to run, serve, preview, open
    or screenshot the app, to check what a UI change looks like, or to add screenshots to a PR.
---

# tagpin preview — run the app, look at it, show it

Tests prove behaviour; screenshots show what a user sees. Look at the app after any change to a page
or component, and put the screenshots in the PR.

## Steps

1. **Start the app in the background** with a local database, under pm2 (the `tagpin-*` commands
   come from sourcing `commands.sh`; in a tool shell: `source commands.sh && tagpin-up`):

    ```bash
    tagpin-up               # production build + local MongoDB → http://localhost:3100 (what users get)
    PORT=3200 tagpin-up     # if 3100 is taken
    tagpin-status           # what pm2 is running    tagpin-logs    its last 40 lines
    ```

    `tagpin-dev` is the dev server, in the foreground: faster to restart, but each page compiles on
    first visit.

2. **It's healthy when `tagpin-up` returns:** it waits for `/api/health` and prints the URL.

    ```bash
    curl -s localhost:3100/api/health    # {"mongodb":"OK", ...}
    ```

3. **Seed the demo user:** `tagpin-seed`. It signs up `demo` (email `demo@example.com`, password
   `DemoPass123`; the login form takes the email, not the username) and imports the 30 tacks in
   `scripts/demo-tacks.json` through the app's own import, so titles and dates are realistic and no
   website is fetched. Running it again imports only tacks it hasn't got yet. Add tacks to that file
   when a change needs different data (e.g. many tags, a long url).
4. **Hand the user a login link, not credentials,** whenever you give them a running preview:
   `PORT=<port> tagpin-open` logs in as demo through the app's own API, makes a "Log in on another
   device" link and prints it. Give the user that link: they open it in their own browser (not an
   editor's built-in one, which drops the cookie) and click "Log in as @demo". It works once and
   expires in 10 minutes; run `tagpin-open` again for a new one. It refuses anything but a local
   app.
5. **Take the screenshots:**

    ```bash
    tagpin-screenshot                          # /profile/demo and /explore → screenshots/*-desktop.png, *-phone.png
    tagpin-screenshot /tacks/search?query=testing
    tagpin-screenshot http://localhost:3200 /profile/demo
    ```

    They are taken logged in as `demo`, at 1280×800 and 390×844, full page, with reduced motion. The
    script is the `gather-evidence` skill's `scripts/screenshot.mts`, shared by every app; tagpin's
    part, the demo sign-in, is `scripts/screenshot-setup.mts`. A page that doesn't answer 2xx fails
    the command.

6. **Look at them** (open each PNG) and check:
    - The newest tack is first.
    - Owner-only controls (edit tags, delete, export, import) show on demo's own profile.
    - Titles, urls and tags read well; a tack without a title still shows its url.
    - At phone width nothing scrolls sideways and nothing overlaps.
    - Whatever the change was meant to do.
7. **Report** what you saw, including anything odd, even if it's unrelated to the change: it may be
   a bug (that's how imported tacks showing oldest first was found).
8. **Pause the server** when you've looked or collected the evidence, unless the user wants it
   running: `tagpin-pause`. It stays in pm2's list, stopped, so its port, memory and CPU are free on
   a machine several sessions share, and `tagpin-resume` starts it again without a rebuild.
   `tagpin-down` removes it. Never leave a server running that `tagpin-status` doesn't show.
   _(Source: the owner, 2026-12-24: "using pm2 to start and pause (eg. after collecting evidence) is
   a great pattern".)_

## Screenshots belong in the PR

**Every PR that changes what the app shows includes desktop and phone screenshots in its
description.**

1. With the app running, run `tagpin-evidence [path ...]` (default `/profile/demo` and `/explore`).
   It seeds, takes the screenshots, and prints a Markdown image tag per file with its local path,
   then, on stderr, the `gh pr edit … --attach` command for them. No keys, no Doppler.
2. Put the tags under the PR template's **Screenshots** heading and attach the files as the
   [`gather-evidence`](https://github.com/aljorhythm/devtools/blob/master/skills/gather-evidence/SKILL.md)
   skill says.

**Demo data only.** tagpin is public, so anyone can see its PRs' attachments: never attach a
screenshot of a real account or the deployed app; the scripts refuse any host but `localhost`.
Screenshots of the deployed app for debugging or observing it are fine; they stay private (local, or
CI's test-results artifact). If they can't be attached, say so in the PR; don't leave the section
out silently.

## Pages

| Path                    | What                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `/`                     | Home                                                                                          |
| `/profile/<username>`   | A user's tacks; `?query=tag1 tag2` filters by tags                                            |
| `/tacks/search?query=…` | Search my tacks                                                                               |
| `/explore`              | My tags with counts                                                                           |
| `/login`, `/signup`     | Auth (screenshot logged out: use a browser context without the cookie, e.g. `playwright-cli`) |
| `/api/health`           | `{"mongodb":"OK"}`                                                                            |
