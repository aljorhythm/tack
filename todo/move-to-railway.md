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
    -   **Copy the variables,** once this PR is merged and step 2 and the token are done:
        `gh workflow run main.yml --repo aljorhythm/tack`. Its first job copies the four values from
        Doppler to Railway and redeploys. Run it again: each should say "unchanged" (if not,
        Railway's `--kv` listing doesn't read as the job expects).
    -   **An email alert** on the workspace's Usage page.

5.  **Agent: check the new address**, which reads only:

    ```bash
    node scripts/check-deployment.mts https://tack-production.up.railway.app --database tack --google
    ```

    "a login from tack's own page isn't taken for another site's" failing with 403 means Railway's
    proxy changes the `Host` header, and nobody can log in: fix `lib/web/another-site.ts` first.

6.  **Owner: add the address at Google**, beside the old one, in the
    [console](https://console.cloud.google.com/auth/overview?project=aljorhythm-tack): the redirect
    url `https://tack-production.up.railway.app/api/auth/callback/google` and the authorised domain
    `tack-production.up.railway.app`.
7.  **Agent: name it in GitHub**, then run the check from there:

    ```bash
    gh variable set PROD_URL --repo aljorhythm/tack --body https://tack-production.up.railway.app
    gh workflow run main.yml --repo aljorhythm/tack
    ```

8.  **Owner: try it.** Sign in with Google, open your profile, save a tack, and use "Log in on
    another device". Reconnect Claude at `https://tack-production.up.railway.app/api/mcp`, and
    replace the address in anything that uses an API key.
9.  **Agent: replace `https://tack.vercel.app`** in the code and docs with the new address, in a PR:
    slice 3 of [production-domain.md](production-domain.md).
10. **Owner: run the database check** (`gh workflow run db-check.yml --repo aljorhythm/tack`), which
    now reads `MONGODB_URI` from Doppler.
11. **Owner: disconnect the Vercel project from GitHub**, once Railway has served tack for a few
    days. It also ends the failing "Vercel" status on every PR. **Right after, check Atlas's Network
    Access:** its `0.0.0.0/0` entry is Vercel's integration's, and may go with it. Then **agent:** a
    PR deleting `vercel.json`, and the owner deletes `VERCEL_TOKEN`, `VERCEL_ORG_ID` and
    `VERCEL_PROJECT_ID` from Doppler `tack/prd`.

**Worth doing:** make `image` a required check on `main` beside `checks` and `scope`. It builds
Railway's image and runs a deploy's checks in it on every PR.

**Not known yet,** as it's only from Railway's docs: that the pre-deploy command runs as written,
that a failed one leaves the old build serving, what the proxy does to the headers, and whether a
push to `main` deploys by itself (the API listed no trigger for the service on 2026-12-30). If it
doesn't, `main.yml` would deploy with `railway up`, as yat6 does. If one is wrong, correct
[railway.md](../docs/railway.md) in the PR that fixes it.

**Done when** `main.yml` passes at the new address, the owner has signed in there, and nothing names
`tack.vercel.app` as tack's address.
