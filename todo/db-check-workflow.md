---
status: now
---

# Add the database check workflow (needs a `gh` login with the `workflow` scope)

`scripts/db-check.mjs` (#135) is on `main`, but the workflow that runs it isn't: a cloud session's
GitHub token, and the `GH_TOKEN` in Doppler `remote-dev/dev` (scopes
`repo, gist, read:org, admin:public_key`), can't push a file in `.github/workflows/`. An agent on
the user's machine can, with a `gh` login that has `workflow` (`gh auth status` shows the scopes).

Add `.github/workflows/db-check.yml` below in its own PR, following the `dev-loop` skill; delete
this file in that PR. CI can't run the workflow on a PR (it reads `DOPPLER_TOKEN`, limited to
`main`), so check it on a read-through; the user runs it after merging (`unique-account-index.md`).
If it stops with "MONGODB_URI is empty", Vercel's `MONGODB_URI` is marked Sensitive and can't be
pulled: it then needs adding to Doppler `tack/prd` (the user does that).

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
