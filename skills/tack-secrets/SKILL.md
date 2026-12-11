---
name: tack-secrets
description:
    Where tack's secrets live (Doppler project `tack`) and how to use them without ever printing or
    storing a value — link a checkout, check which keys are present, run a command with secrets
    injected, add or rotate a key. Use when a command or skill needs a secret (Cloudinary for
    gather-evidence, the prod MongoDB URI, the Vercel token), when one is reported missing, or when
    asked to set up, add, rotate or check secrets.
---

# tack secrets — Doppler

All of tack's secrets live in **Doppler project `tack`**, never in the repo, `.env` files, shell
profiles or chat. A command gets them only while it runs, through `doppler run -- <cmd>`.

## Configs

| Config | Holds                                                                                           | Used by                                                                                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`  | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (references to `shared`) | `gather-evidence` (PR screenshots)                                                                                                                                                           |
| `prd`  | `MONGODB_URI`, `AUTH_TOKEN_SECRET`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`        | prod operations; the deployed app reads its own copies from Vercel env; CI reads this config with `DOPPLER_TOKEN`, in the GitHub environments Preview and Production, both limited to `main` |

Local development needs **no secrets**: `tack-dev` and `tack-e2e` use a local MongoDB and a dev-only
`AUTH_TOKEN_SECRET`.

**References, not copies.** Secrets used by more than one project live once in **Doppler project
`shared`** (config `dev`), and each project references them: `tack/dev` has
`CLOUDINARY_API_KEY = ${shared.dev.CLOUDINARY_API_KEY}`. Rotating a key in `shared` updates every
project that points at it. Put a new cross-project secret in `shared` and reference it; keep
tack-only secrets (the prod database, Vercel) in `tack`.

## Set up a machine (once)

```bash
brew install dopplerhq/cli/doppler     # if `doppler --version` fails
doppler login
source commands.sh && tack-secrets-setup   # links this checkout to tack/dev (reads doppler.yaml)
tack-secrets-check                     # names only: ok / missing per key
```

## Use a secret

```bash
doppler run -- <command>                            # dev config (this checkout's default)
doppler run -c prd -- <command>                     # prod config, for a single command
doppler run -- bash -c 'test -n "$CLOUDINARY_API_KEY" && echo present'   # check without printing
```

## Rules

-   **Never print, echo, log, commit or paste a value.** That includes `doppler secrets get`,
    `doppler secrets` (prints values), `env`, and `set -x` around `doppler run`. Check presence by
    name only (`tack-secrets-check`, or `test -n` as above).
-   **Never write values to disk:** no `.env` files, no `doppler secrets download`, no `export` in a
    profile.
-   **Scope prod to one command.** Use `doppler run -c prd -- <cmd>` for the single command that
    needs it; never make `prd` this checkout's default.
-   **Adding or rotating a key:** the user sets the value (`doppler secrets set KEY -c <config>`
    prompts for it, or the Doppler dashboard). Don't ask them to paste it into the chat. If the
    secret is (or will be) used by another project too, put it in `shared` and set a reference here:
    `doppler secrets set --silent 'KEY=${shared.dev.KEY}' -c <config>`.
-   **Copying a value between configs** without seeing it: pipe it,
    `doppler secrets get KEY -p <from> -c <cfg> --plain | tr -d '\n' | doppler secrets set KEY -p <to> -c <cfg> --silent`,
    then compare hashes (`... --plain | shasum`), never the values.
-   After adding a key, update the table above and `tack-secrets-check` in `commands.sh` in the same
    PR.

## Troubleshooting

-   **`You must provide a token` / `Unable to get token`:** not logged in; run `doppler login`.
-   **`tack-secrets-check` says missing:** the key isn't in that config yet; ask the user to add it
    (see Rules).
-   **A reference shows up as literal `${...}`:** the referenced project or key doesn't exist, or
    your Doppler user can't read it.
