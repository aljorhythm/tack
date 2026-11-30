[![CI](https://github.com/aljorhythm/tack/actions/workflows/main.yml/badge.svg?branch=main)](https://github.com/aljorhythm/tack/actions/workflows/main.yml)

[![deploy to prod](https://github.com/aljorhythm/tack/actions/workflows/prod-deploy.yml/badge.svg?branch=main)](https://github.com/aljorhythm/tack/actions/workflows/prod-deploy.yml)

# Product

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
-   workflow supported by `nodemon`, `makefile`
-   continuously deployed with `github actions`
-   hosted in `vercel`

# Contribution

Requires Node 22 (see `.nvmrc`). `make setup` installs dependencies, Playwright browsers and agent skills.

## Environment variables

Both are optional locally:

-   `MONGODB_URI`: if unset, `npm run dev` and `make test-e2e` start a local MongoDB 6.0 via
    `mongodb-memory-server`, with data kept in `.dev-db/` (delete it to reset).
-   `AUTH_TOKEN_SECRET`: defaults to a dev-only value locally.

## Development

```
npm run dev -- -p 3100            # app + local database
make test-nowatch                 # unit tests
make test-e2e                     # build, start on port 3100, run API + browser tests, stop
PORT=3200 make test-e2e           # if 3100 is taken
make HOST=https://... test-e2e    # against a deployment (CI does this)
HEADED=1 make test-e2e            # watch the browser
```
