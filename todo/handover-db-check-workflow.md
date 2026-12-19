---
status: now
---

# Add the database check workflow, then use it to unblock main's deploy

Handover from a cloud session (2026-12-19) to an agent on the user's machine. A cloud session's
GitHub token has no `workflow` scope, so it can't push a file in `.github/workflows/`; neither does
the `GH_TOKEN` in Doppler `remote-dev/dev` (scopes `repo, gist, read:org, admin:public_key`). A
local agent pushing with the user's own `gh` login can, if that login has `workflow`
(`gh auth status` shows the scopes; `gh auth refresh -h github.com -s workflow` adds it).

## Where things stand

-   #135 is merged: the unique indexes on `users.email` and `users.username` are made when an
    instance starts (`instrumentation.ts`), and `scripts/db-check.mjs` is the read-only report. Its
    workflow file didn't make it in (above).
-   main's pipeline still fails, at the two "sign-ups at the same time" API tests against the Vercel
    preview (run for 4cf807f): 3 accounts get one email. So `prod-deploy.yml` is skipped and **prod
    is still on 0cc2dac** (#121 Better Auth is live; #133 and #135 are not).
-   **The Vercel previews use the prod database** (the user, 2026-12-19). So every run of main's API
    and browser tests signs up test accounts in prod, and the "sign-ups at the same time" tests have
    most likely left prod accounts sharing an email or a username.
-   Likely cause of the failures, not yet confirmed: those shared emails or usernames stop MongoDB
    building the unique index, so nothing stops the race. See `unique-account-index.md` and
    `main-deploy-failing.md`.

## Steps

1. Add `.github/workflows/db-check.yml` (below) in its own PR, following the `dev-loop` skill. CI
   can't run it on a PR (it reads `DOPPLER_TOKEN`, limited to `main`). The user merges it.
2. The user runs it: Actions → "database check (read-only)" → Run workflow, with `production`
   (`preview` is the same database until they're separated). It prints indexes, counts and account
   ids, never emails or usernames.
    - If it stops with "MONGODB_URI is empty", Vercel's `MONGODB_URI` is marked Sensitive and can't
      be pulled: it then needs adding to Doppler `tack/prd` (the user does that).
3. If accounts share an email or a username: they're probably test accounts from main's runs, but
   they're in prod, so removing them is a prod write: the user decides, and it goes through a CI
   workflow on `main`, not a local connection (CLAUDE.md: no prod access from local).
4. Separate the previews' database from prod (the user is weighing Railway, with a database per PR
   environment, against Atlas with a database per preview). Until then, main's tests keep writing
   test accounts into prod.
5. Once the indexes build, main's run should pass and deploy. Then delete this file,
   `unique-account-index.md` and `main-deploy-failing.md`.

## The workflow file

```yaml
name: database check (read-only)

# Run by hand ("Run workflow") on main, to look at prod's or the previews' database from CI instead of
# a local machine. Read-only: prints indexes, counts and account ids (scripts/db-check.mjs), never an
# email, a username, a token or a tack's contents.

on:
    workflow_dispatch:
        inputs:
            target:
                description: Which deployment's database
                type: choice
                options: [production, preview]
                default: production

permissions:
    contents: read

jobs:
    check:
        timeout-minutes: 10
        runs-on: ubuntu-latest
        # Limited to main; holds DOPPLER_TOKEN (Doppler tack/prd).
        environment: ${{ inputs.target == 'preview' && 'Preview' || 'Production' }}

        steps:
            - uses: actions/checkout@v4
            - uses: actions/setup-node@v4
              with:
                  node-version: 24
                  cache: "npm"
            - run: npm ci
            - name: Secrets from Doppler
              uses: dopplerhq/secrets-fetch-action@b2b4eeeab4991d60546bcba16f46a189eda9e764 # v2.0.1
              with:
                  doppler-token: ${{ secrets.DOPPLER_TOKEN }}
                  inject-env-vars: true
            - name: Install Vercel CLI
              run: npm install --global vercel@latest
            # The database url comes from Vercel's own settings, so it isn't copied into Doppler.
            - name: Database url from Vercel (${{ inputs.target }})
              env:
                  TARGET: ${{ inputs.target }}
              run:
                  vercel env pull "$RUNNER_TEMP/vercel.env" --yes --environment="$TARGET"
                  --token="$VERCEL_TOKEN" > /dev/null
            - name: Check the database
              run: node --env-file="$RUNNER_TEMP/vercel.env" scripts/db-check.mjs
            - name: Remove the pulled settings
              if: always()
              run: rm -f "$RUNNER_TEMP/vercel.env"
```

## Also waiting on the user

-   **Google sign-in** (`google-sign-in.md`): needs the user's Google OAuth client.
    `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` aren't in Doppler yet (checked 2026-12-19).
-   **Doppler access:** a cloud session's Doppler login reads every project, prod configs included
    (`tack/prd`, and other apps' `prd`/`prod`). Limit `tack/prd` to the CI service token and give
    sessions a login scoped to dev configs.
