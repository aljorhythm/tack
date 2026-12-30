---
status: now # now | next | later
owner: Make the Railway project, and set its secrets in Doppler and there
---

# Finish moving tack to Railway: the steps that need your own machine and logins

tack.vercel.app has been off since 2026-12-29: every page answers 402, as Vercel's free allowance
ran out. The code for Railway is on `main` since 2026-12-30
([#262](https://github.com/aljorhythm/tack/pull/262)). What's left needs the owner's accounts, so a
cloud session couldn't do it. This is for a session on the owner's machine, with the owner there.
Read [railway.md](../docs/railway.md) first.

**Owner** steps are the owner's to do: an agent gives the command or the page, and never asks for a
value, prints one, or runs a command that reads Doppler `tack/prd`. **Agent** steps can go ahead.
Tick a step here only in a PR; the order matters.

1.  **Agent: sync the checkout** (`node .claude/skills/sync-trunk/scripts/sync-trunk.mts`). Railway
    must build #262 or later: code from before it would leave password sign-up open on prod's
    database.
2.  **Owner: put the secrets in Doppler `tack/prd`.** `MONGODB_URI` is set (2026-12-30), with a new
    Atlas database user. `AUTH_TOKEN_SECRET` is made new, as Vercel's wasn't kept; without seeing
    it:

    ```bash
    source commands.sh
    openssl rand -hex 32 | tr -d '\n' | tack-doppler prd secrets set AUTH_TOKEN_SECRET --silent
    ```

    The two Google ones are already there.

3.  **Done: the database's door.** Atlas's Network Access already lets in `0.0.0.0/0` (an entry
    Vercel's integration made: see step 11).
4.  **Done (2026-12-30): the Railway project**, made with the CLI and API: project `tack`, service
    `tack`, settings as in [railway.md](../docs/railway.md), address
    https://tack-production.up.railway.app. Then, owner:

    -   **tack's Railway token.** At
        https://railway.com/project/6e4399b1-24ee-4db8-ad95-76cdcc4c62b3/settings/tokens, make a
        project token for `production`, named `github-actions`, and store it:
        `tack-doppler prd secrets set RAILWAY_TOKEN --silent`. Not yat6's token, nor the workspace
        one.
    -   **Done (2026-12-30): the variables.** #267's merge ran `main.yml`, which copied the four
        from Doppler and deployed; #268's said "unchanged" for each.
    -   **An email alert** on the workspace's Usage page.

5.  **Done (2026-12-30): the new address passes all 12 checks**, from the pre-deploy command and
    from outside, which reads only:

    ```bash
    node scripts/check-deployment.mts https://tack-production.up.railway.app --database tack --google
    ```

    "a login from tack's own page isn't taken for another site's" failing with 403 means Railway's
    proxy changes the `Host` header, and nobody can log in: fix `lib/web/another-site.ts` first.

6.  **Done (2026-12-30): the address at Google**, beside the old one (saving the redirect url added
    the domain by itself), in the
    [console](https://console.cloud.google.com/auth/overview?project=aljorhythm-tack): the redirect
    url `https://tack-production.up.railway.app/api/auth/callback/google` and the authorised domain
    `tack-production.up.railway.app`.
7.  **Done (2026-12-30): named in GitHub**, and checked from there:

    ```bash
    gh variable set PROD_URL --repo aljorhythm/tack --body https://tack-production.up.railway.app
    gh workflow run main.yml --repo aljorhythm/tack
    ```

8.  **Owner: try it.** Google sign-in works, with prod's accounts (2026-12-30). Still: open your
    profile, save a tack, and use "Log in on another device". Reconnect Claude at
    `https://tack-production.up.railway.app/api/mcp`, and replace the address in anything that uses
    an API key.
9.  **Done (2026-12-30): `https://tack.vercel.app` replaced** in the code and docs with the new
    address, in a PR: slice 3 of [production-domain.md](production-domain.md).
10. **Owner: run the database check** (`gh workflow run db-check.yml --repo aljorhythm/tack`), which
    now reads `MONGODB_URI` from Doppler.
11. **Done (2026-12-30): the Vercel project is disconnected from GitHub,** early, as Vercel was
    blocked and couldn't serve tack anyway, and `vercel.json` is deleted. Prod still reached the
    database after. Still, owner: delete `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`
    from Doppler `tack/prd`. **Keep Vercel's Atlas integration** (and so the Vercel project) until
    Atlas's Network Access has a `0.0.0.0/0` entry of its own: the one there is the integration's,
    and Railway reaches the database through it.

**Worth doing:** make `image` a required check on `main` beside `checks` and `scope`. It builds
Railway's image and runs a deploy's checks in it on every PR.

**Seen on 2026-12-30:** the pre-deploy command runs as written, and the proxy keeps the headers a
login needs. A push to `main` doesn't deploy by itself: `main.yml` deploys each one. **Still not
known:** that a failed pre-deploy leaves the old build serving. **Found:** prod logs a clash over
the unique index on `users.email`: see [email-index-conflict.md](email-index-conflict.md).

**A mistake to avoid:** prod's first `MONGODB_URI` in Doppler was the preview cluster's, and the
checks passed, as they compare only the database's name (`tack` on both). Prod ran on preview data
for its first hour (2026-12-30) until the owner saw it. The preview URI is now in `tack/stg`. And
`main.yml`'s check passed against the old build: a redeploy for a variable has the same commit, so
"prod runs this commit" is true before the new build is up.

**Done when** `main.yml` passes at the new address, the owner has signed in there, and nothing names
`tack.vercel.app` as tack's address.
