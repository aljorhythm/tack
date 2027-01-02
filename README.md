[![CI](https://github.com/aljorhythm/tack/actions/workflows/main.yml/badge.svg?branch=main)](https://github.com/aljorhythm/tack/actions/workflows/main.yml)

# tagpin

Saves links with tags, so you can find them again: [tagpin.app](https://tagpin.app). It was called
tack until January 2027, and the code, the API and the commands still use that name.

What it is and the product decisions behind it: [product.md](product.md).

# Technology

-   written in `typescript`
-   Password hashing with `bycryptjs`
-   Persistence with `mongodb`
-   api middleware with `next-connect`
-   unit testin with `jest`
-   E2E and API testing with `playwright`
    -   extended matchers with `expect-playwright`
-   styling with `tailwind.css`
-   workflow supported by `commands.sh` (`tack-*` shell functions)
-   tested with `github actions`
-   hosted on `railway`, which deploys `main`

# Contribution

**From outside the project?** Read [CONTRIBUTING.md](CONTRIBUTING.md) before you write code: ask
first, then open a pull request.

**Collaborating with aljorhythm's playbook?** Read its
[Contributing](https://github.com/aljorhythm/aljorhythm-playbook#contributing) section first: your
own accounts, setup, and how work flows from a work item to a merged PR.

Read [development.md](development.md) first (agents: [CLAUDE.md](CLAUDE.md)): practices, testing,
vocabulary, layout and agent skills.

Everyday commands are shell functions in [`commands.sh`](commands.sh). Source it (add the line to
`~/.zshrc` to always have them), then run them from any directory. `tack-help` lists them all. They
run on the Node version in `.nvmrc` (via [mise](https://mise.jdx.dev) when installed).

```sh
source ~/tack/commands.sh
tack-install                    # first time: dependencies, Playwright browsers, agent skills, git hooks
tack-dev                        # app + local database → http://localhost:3100
tack-explore                    # build, start, seed demo data, open in your browser logged in as demo
tack-check                      # typecheck + unit tests, before committing
tack-e2e                        # build, start on port 3100, API + browser tests, stop
PORT=3200 tack-e2e              # if 3100 is taken
HOST=https://... tack-e2e       # against a deployment (CI does this)
HEADED=1 tack-e2e               # watch the browser
```

## Secrets

Secrets live in Doppler project `tack`; secrets shared with other projects, like Cloudinary (the
`gather-evidence` fallback), live once in project `shared` and are referenced from `tack`. Local
development needs none. Once per machine: `doppler login`. Every Doppler call goes through
`tack-doppler <config>` ([`scripts/doppler.mts`](scripts/doppler.mts), copied from devtools), which
always names project `tack` and ignores the machine's defaults; `tack-secrets-check` lists which
keys are present (names only). Prod secrets are for CI only. The `tack-secrets` skill has the rules.

## Agent skills

Pinned in [`skills-lock.json`](skills-lock.json) and installed into `.claude/skills/` (gitignored)
by `tack-install`. Our own skills live in [`skills/`](skills/); after editing one, run
`tack-skills-own`.

## Environment variables

Both are optional locally:

-   `MONGODB_URI`: if unset, `tack-dev` and `tack-e2e` start a local MongoDB 6.0 via
    `mongodb-memory-server`, with data kept in `.dev-db/` (`tack-db-reset` empties it).
-   `AUTH_TOKEN_SECRET`: signs session cookies (Better Auth); defaults to a dev-only value locally.
