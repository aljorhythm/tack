---
name: tagpin-secrets
description:
    Where tagpin's secrets live (Doppler project `tagpin`) and how to use them without ever printing
    or storing a value — link a checkout, check which keys are present, run a command with secrets
    injected, add or rotate a key. Prod secrets are for CI only. Use when a command or skill needs a
    secret (Cloudinary for gather-evidence's fallback), when a task seems to need prod access, when
    one is reported missing, or when asked to set up, add, rotate or check secrets.
---

# tagpin secrets — Doppler

All of tagpin's secrets live in **Doppler project `tagpin`**, never in the repo, `.env` files, shell
profiles or chat. A command gets them only while it runs, through
`tagpin-doppler <config> run -- <cmd>`.

## Configs

| Config | Holds                                                                                                                                                                                                           | Used by                                                                                                                                                                                                                                                   |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`  | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (references to `shared`); `TELEGRAM_BOT_TOKEN` (`@tagpin_preview_bot`'s, to try things with)                                             | `gather-evidence`'s Cloudinary fallback for PR screenshots; `tagpin-evidence` needs none                                                                                                                                                                  |
| `prd`  | `MONGODB_URI`, `AUTH_TOKEN_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAIL` (who may open `/admin`), `TELEGRAM_BOT_TOKEN` (`@tagpin_bot`'s); `RAILWAY_TOKEN` (tagpin's Railway project token) | **CI only**: `main.yml` and the database check read this config with `DOPPLER_TOKEN`, in the GitHub environment Production, limited to `main`. `main.yml` copies the app's own into Railway's variables, which the deployed app reads (`docs/railway.md`) |

Local development needs **no secrets**: `tagpin-dev` and `tagpin-e2e` use a local MongoDB and a
dev-only `AUTH_TOKEN_SECRET`.

**No prod access from a local machine** (a laptop or a cloud session), unless it is super urgent and
the user says so for that one task. Anything that needs prod (a data check, an `explain()`, a
cleanup) runs in CI: a workflow on `main` in the Production environment, run by the user, that
prints counts and ids, never emails, tokens or what's saved. A prod write is the user's call.

**References, not copies.** Secrets used by more than one project live once in **Doppler project
`shared`** (config `dev`), and each project references them: `tagpin/dev` has
`CLOUDINARY_API_KEY = ${shared.dev.CLOUDINARY_API_KEY}`. Rotating a key in `shared` updates every
project that points at it. Put a new cross-project secret in `shared` and reference it; keep
tack-only secrets (the prod database) in `tack`.

## Set up a machine (once)

```bash
brew install dopplerhq/cli/doppler     # if `doppler --version` fails
doppler login
source commands.sh && tagpin-secrets-check   # names only: ok / missing per key in tagpin/dev
```

## Use a secret

```bash
tagpin-doppler dev run -- <command>
tagpin-doppler dev run -- bash -c 'test -n "$CLOUDINARY_API_KEY" && echo present'   # check without printing
tagpin-doppler dev secrets --only-names                                             # names, never values
```

**Always `tagpin-doppler <config>`, never bare `doppler`.** It runs `scripts/doppler.mts` (copied
from devtools, never edited here), which names `--project tagpin --config <config>` on every call
and ignores the machine's defaults (`DOPPLER_*` variables, a `doppler setup` for a folder or for
`/`). A session worktree is a new folder that no `doppler setup` linked, so a bare `doppler run`
there reaches whatever the machine defaults to, and keys that exist look missing. _(Source: yat6-me,
a cloud session defaulted to another project, 2026-12-13; carried to tack, 2026-12-20.)_

## Rules

-   **Never print, echo, log, commit or paste a value.** That includes `doppler secrets get`,
    `doppler secrets` (prints values), `env`, and `set -x` around `doppler run`. Check presence by
    name only (`tagpin-secrets-check`, or `test -n` as above).
-   **Never write values to disk:** no `.env` files, no `doppler secrets download`, no `export` in a
    profile.
-   **Don't use `prd` locally.** Not even read-only. Go through CI (above). If the user says it's
    super urgent, scope it to that one command (`tagpin-doppler prd run -- <cmd>`), and say
    afterwards what was run.
-   **Adding or rotating a key:** the user sets the value (`tagpin-doppler <config> secrets set KEY`
    prompts for it, or the Doppler dashboard). Don't ask them to paste it into the chat. If the
    secret is (or will be) used by another project too, put it in `shared` and set a reference here:
    `tagpin-doppler <config> secrets set --silent 'KEY=${shared.dev.KEY}'`.
-   **Copying a value between configs** without seeing it: pipe it,
    `doppler secrets get KEY -p <from> -c <cfg> --plain | tr -d '\n' | doppler secrets set KEY -p <to> -c <cfg> --silent`,
    then compare hashes (`... --plain | shasum`), never the values.
-   After adding a key, update the table above and `tagpin-secrets-check` in `commands.sh` in the
    same PR.

## Troubleshooting

-   **`You must provide a token` / `Unable to get token`:** not logged in; run `doppler login`.
-   **`tagpin-secrets-check` says missing:** the key isn't in `tagpin/dev` yet; ask the user to add
    it (see Rules).
-   **`tagpin-secrets-check` says it can't read `tagpin/dev`:** not logged in, or your Doppler user
    has no access to the project.
-   **A reference shows up as literal `${...}`:** the referenced project or key doesn't exist, or
    your Doppler user can't read it.
