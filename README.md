[![CI](https://github.com/aljorhythm/tack/actions/workflows/main.yml/badge.svg?branch=main)](https://github.com/aljorhythm/tack/actions/workflows/main.yml)

[![deploy to prod](https://github.com/aljorhythm/tack/actions/workflows/prod-deploy.yml/badge.svg?branch=main)](https://github.com/aljorhythm/tack/actions/workflows/prod-deploy.yml)

# Product

What tack is and the product decisions behind it: [product.md](product.md).

Old planning boards (2022, may be stale):

[Mural Canvas](https://app.mural.co/invitation/mural/twma7655/1661487340741?sender=uafe6f99b472d75abca6b1727&key=dcc5b1d2-015b-42bb-b1bc-66d0d7f52696)

[Trello](https://trello.com/invite/b/e7vsZBhG/125c5035cec022001b3bfc841abee266/tack)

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
-   continuously deployed with `github actions`
-   hosted in `vercel`

# Contribution

Read [development.md](development.md) first (agents: [CLAUDE.md](CLAUDE.md)): practices, testing,
vocabulary, layout and agent skills.

Everyday commands are shell functions in [`commands.sh`](commands.sh). Source it (add the line to
`~/.zshrc` to always have them), then run them from any directory. `tack-help` lists them all. They
run on the Node version in `.nvmrc` (via [mise](https://mise.jdx.dev) when installed).

```sh
source ~/tack/commands.sh
tack-install                    # first time: dependencies, Playwright browsers, agent skills, git hooks
tack-dev                        # app + local database → http://localhost:3100
tack-explore                    # build, start, seed demo data, open in your browser signed in as demo
tack-check                      # typecheck + unit tests, before committing
tack-e2e                        # build, start on port 3100, API + browser tests, stop
PORT=3200 tack-e2e              # if 3100 is taken
HOST=https://... tack-e2e       # against a deployment (CI does this)
HEADED=1 tack-e2e               # watch the browser
```

## Secrets

Secrets live in Doppler project `tack` (see [`doppler.yaml`](doppler.yaml)); secrets shared with
other projects, like Cloudinary, live once in project `shared` and are referenced from `tack`. Local
development needs none. Once per machine: `doppler login`, then `tack-secrets-setup`;
`tack-secrets-check` lists which keys are present (names only). The `tack-secrets` skill has the
rules.

## Agent skills

Pinned in [`skills-lock.json`](skills-lock.json) and installed into `.claude/skills/` (gitignored)
by `tack-install`. Our own skills live in [`skills/`](skills/); after editing one, run
`tack-skills-own`.

## Environment variables

Both are optional locally:

-   `MONGODB_URI`: if unset, `tack-dev` and `tack-e2e` start a local MongoDB 6.0 via
    `mongodb-memory-server`, with data kept in `.dev-db/` (`tack-db-reset` empties it).
-   `AUTH_TOKEN_SECRET`: defaults to a dev-only value locally.
