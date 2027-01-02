# Development

How we build tagpin. Read this before changing code. People and agents read "tagpin" and "pin"; the
code, routes, scopes, MCP tool names and data keep the older "tack" ([product.md](product.md)):
write new words on a page, in an answer or in a tool's description with the new ones.

## Setup

All everyday commands are shell functions in [`commands.sh`](commands.sh). **Source it** (add the
line to `~/.zshrc` to always have them), then run them from any directory. `tagpin-help` lists them
all:

```sh
source ~/tack/commands.sh
```

```sh
tagpin-install          # first time: dependencies, Playwright browsers, agent skills, git hooks
tagpin-watch            # TDD loop (unit tests on save)
tagpin-check            # typecheck + lint + unit tests at 100% coverage — must pass before every commit
tagpin-coverage         # unit tests + coverage (files below 100% listed; report in coverage/)
tagpin-e2e              # build, start on port 3100 with a local db, API + browser tests, stop
                      # tagpin-check and tagpin-e2e wait for a slot shared by every session on the machine (scripts/heavy.mts,
                      # HEAVY_SLOTS, default 2), so several sessions' checks take turns instead of running it out of memory
tagpin-dev              # app + local MongoDB → http://localhost:3100
tagpin-explore          # try it yourself: build, start, seed, open logged in as demo (Ctrl-C stops)
tagpin-up               # the production build in the background under pm2, healthy before it returns
tagpin-pause            # stop it but keep it in pm2 (port, memory and CPU free); tagpin-resume starts it again
tagpin-status           # what pm2 is running; tagpin-logs: its last lines; tagpin-down: remove it
tagpin-seed             # demo user (demo@example.com / DemoPass123) + tacks in the running app
tagpin-open             # your browser, logged in as demo by a login link (local or a preview)
tagpin-screenshot       # desktop + phone screenshots as demo → screenshots/
tagpin-evidence         # screenshots → Markdown for the PR + the gh pr edit --attach command
```

-   **Node 24** (`.nvmrc`). Commands run on it through mise, whatever your shell's default Node is.
-   **No secrets needed locally.** `tagpin-dev` and `tagpin-e2e` start a local MongoDB 6.0 (data in
    `.dev-db/`) and use a dev-only `AUTH_TOKEN_SECRET`. Real secrets live in Doppler; see the
    `tagpin-secrets` skill.
-   **Stack:** Next.js 16 (pages router, Turbopack, API routes with `next-connect`), React 19,
    TypeScript 5.9, MongoDB driver 7, Tailwind 3.
-   **Type-only imports use `import type`** (`verbatimModuleSyntax` is on): Turbopack loads every
    import at runtime, and a type-only module has nothing to load. Types live in `.ts` files, not
    `.d.ts`; global declarations go in `types/`.
-   **The compiler and the linter are strict,** so a constraint is a type that's checked: a list
    item may be missing (`noUncheckedIndexedAccess`), a `switch` lists every case instead of a
    `default`, and a promise is awaited or marked `void`. Fix what they find by narrowing or
    parsing, never with a cast, a `!` or a disable comment. In a test, `present(value)`
    (`test-helpers/present.ts`) fails it when the value is missing.
-   **Only routes in `pages/`:** Next builds every file there as a page or API route, so domain
    code, persistence, helpers, hooks and their tests go in `lib/` (`api-tests/routes.spec.ts`
    checks they aren't served).
-   **Subdomains stay apart (DDD):** each folder in `lib/` (`tacks`, `accounts`, `page-content`,
    `identity`) keeps its types, rules and persistence together and imports only `shared/`, never
    another subdomain. Anything that joins them (e.g. adding a tack fetches the page's title) goes
    in `lib/app/`.
-   **Check `tagpin-dev` as well as the build:** some Next errors (e.g. a `<Link>` with an `<a>`
    child) only show in development.

## Practices

| Practice                      | What it means here                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Keep it simple**            | Build only what is needed now. No speculative options, layers or config. Delete what isn't used.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **TDD**                       | Write a failing test, watch it fail, make it pass, then refactor. Every change starts with a test (see the `tagpin-tdd` skill).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **100% unit coverage**        | `tagpin-check` fails below 100% statements, branches, functions and lines, locally and in CI. New code comes with unit tests that keep it there. Only routes (`pages/`) and MongoDB persistence (`*-repository.ts`, `shared/mongodb.ts`) are left out, in `jest.config.js`, because the API and browser tests cover them; no `istanbul ignore`.                                                                                                                                                                                                                                                                                                   |
| **Pure rules, thin handlers** | Put rules in pure functions that unit tests can reach without a database (e.g. `lib/tacks/archive.ts`, `tags.ts`). API handlers only parse the request, call the user, and shape the response.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Scope by user**             | Every read or write of a user's tacks filters by `userId` in persistence. Ownership is checked on the server (`req.user`, `isOwner`), never only by hiding a button. Handlers that need a user are wrapped in `withUser` (`lib/web/request.ts`), which answers 401 when logged out.                                                                                                                                                                                                                                                                                                                                                               |
| **Parse, don't validate**     | Turn untrusted input (request bodies and query, uploaded files) into typed data once, where it comes in, and use only that: `TACK_INPUT.parse(req.body)`, `parseArchive`. A parser returns the data or throws; it never returns a flag or null for the caller to check, so no `safeParse` and `.success`. A `ZodError` is a 400 that says what's wrong (`tackNextConnect`), not a 500. Don't `as`-cast outside data. JSON read back (`response.json()`, `JSON.parse`) is outside data too: parse it with the schema next to its type (`TACK_JSON`, `USER`), the one the server's docs use; lint's no-unsafe rules stop `any` reaching typed code. |
| **Tags are sanitized once**   | `sanitizeTag` (strip leading `#`, lowercase) on every way in: adding, editing, importing. Queries use the same rule.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **No network in tests**       | New tests must not reach real websites. Some old ones still do (see Testing).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Testing

| Level    | Where                                            | Runs with                     | What                                                                                                                                            |
| -------- | ------------------------------------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit     | `**/*.test.ts(x)` next to the code (Jest, jsdom) | `tagpin-test`, `tagpin-watch` | Pure rules (tags, archive format) and React components with Testing Library. `fetch` is mocked globally (`jest.setup.js`).                      |
| External | `**/*.test.external.ts` (Jest, node)             | `tagpin-test-external`        | Title and text fetching against real websites. Network-dependent by design; not part of `tagpin-check`.                                         |
| API      | `api-tests/*.spec.ts` (Playwright `request`)     | `tagpin-e2e`                  | HTTP endpoints against a running app and real MongoDB. Each test signs up its own user (`test-helpers/api-user.ts`), so tests never share data. |
| Browser  | `e2e-tests/*.spec.ts` (Playwright)               | `tagpin-e2e`                  | User journeys in Chromium (desktop), Pixel 4 and iPhone 11 (WebKit). `test-helpers/e2e-user.ts` gives a logged-in browser context.              |

-   **Run API and browser tests against a production build** (`tagpin-e2e` does this). Against
    `tagpin-dev` each page compiles on first hit and tests time out: 31 failures in 42 min, against
    78 passes in 1.4 min on a build.
-   **A deploy doesn't repeat the PR's tests.** They ran on the same code. It runs
    `scripts/check-deployment.mts` instead, a dozen requests that only read: on each new build
    before it's live, and on prod after. `tagpin-e2e` runs the same checks on the local build. Add
    one when something can break only where the app is deployed; it must be safe to ask of prod,
    whose database a new build already uses. Why:
    [ADR 0005](docs/adr/0005-lean-deploys-on-railway.md).
-   **Watch a browser test:** `HEADED=1 tagpin-e2e`. Run one file against a running app:
    `TEST_HOST=http://localhost:3100 npx playwright test e2e-tests/archive.spec.ts`.
-   **No internet in tests.** Pages a test tacks for their title or text are served by the app
    itself from `public/test-sites/` (`test-helpers/test-sites.ts`), so the server fetches from its
    own host. Other test tacks use `.invalid` urls (`invalidUrl()` in `test-helpers/tacks.ts`),
    which fail instantly. Only `*.test.external.ts` reaches real websites, on purpose.
-   **Google is faked in tests:** `tagpin-e2e` starts the app with `FAKE_GOOGLE=1`, which loads
    `test-helpers/fake-google.mjs` into the server to answer its one call to Google, and the specs
    play Google's page (`test-helpers/google.ts`). To look at it by hand, start the app the same
    way; the real one needs [a client](docs/google-sign-in.md).
-   **Known flake:** under heavy machine load, WebKit (iPhone 11) browser tests can time out waiting
    for an element. Rerun the failing file before suspecting the change.
-   **CI:** every PR runs `.github/workflows/pr.yml` (install, format check, `tagpin-check`,
    `tagpin-e2e` on a clean machine with a local MongoDB); a docs-only PR (only `*.md`, `todo/`,
    `docs/`) runs documentation checks (`scripts/doc-check.mts`, prettier) instead of the code
    checks. It also builds the image Railway will, and runs a deploy's checks in it. **Pushes to
    `main` deploy to prod** unless only docs or agent tooling changed: `main.yml` runs all of
    `pr.yml`'s jobs again and deploys only if they pass, Railway builds the
    [Dockerfile](Dockerfile), checks the build, then switches over, and `main.yml` checks the public
    address. Settings, going back and cost: [docs/railway.md](docs/railway.md).

**Which database:** each environment has its own.

| Where                                    | `MONGODB_URI`                             | Database       |
| ---------------------------------------- | ----------------------------------------- | -------------- |
| Prod                                     | Railway's variables                       | `tack`         |
| Any other Railway environment (none now) | Railway's variables                       | `tack-preview` |
| Local, PR checks                         | none: a local MongoDB (`with-dev-db.mjs`) | `tack`         |

-   `/api/health` names the one in use, and a deploy to prod stops if it isn't `tack`. Why:
    [ADR 0003](docs/adr/0003-previews-use-their-own-database.md).
-   **To look at prod's,** run the **database check (read-only)** workflow on `main`
    (`gh workflow run db-check.yml`). It prints only index names, counts, and how a profile's
    queries run and how long they take, as CI logs are public. Add to `scripts/db-check.mjs` rather
    than connecting from a laptop.
-   **Indexes on `tacks`** keep a query from reading every account's tacks: an account's tacks,
    newest first, and who saved when (the admin's analytics). tack makes them at startup
    (`createTackIndexes`). A new query on `tacks` uses one of them or brings its own: the database
    check should show `IXSCAN`, not `COLLSCAN`.
-   **Unique indexes** on `users.email` and `users.username` stop two sign-ups at the same time from
    sharing one. tack makes them at startup (`email_1`, `username_1`) and Better Auth makes its own
    (`users_email_uidx`, `users_username_uidx`). MongoDB can't build one while accounts already
    share a value: if the "sign-ups at the same time" tests fail, check that first.

**Screenshots in PRs:** every PR that changes what the app shows includes desktop and phone
screenshots in its description, from the local app with demo data, never a real account
(`tagpin-evidence`, see the `tagpin-preview` skill). They go under the PR template's **Evidence**
section; the
[`gather-evidence`](https://github.com/aljorhythm/devtools/blob/master/skills/gather-evidence/SKILL.md)
skill has how to attach them.

**Screenshots from the tests:** the browser tests keep a screenshot of the main screens (profile,
explore) on every device, with `test-helpers/screenshot.ts`. CI keeps them in each run's
`test-results` artifact: a PR's from the local app, `main`'s from the deployed preview. Add one to a
test when a reviewer would want to see that screen; not every flow needs one.

## Ubiquitous language

| Term                | Meaning                                                                                                                                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tack**            | A saved link, which people see as a **pin**: `url`, `tags`, `title` (fetched when added, and again later while it's `null`: `lib/app/title-retries.ts`), `created_at`, owned by one user.                                                                 |
| **Tag**             | A lowercase word without a leading `#`. Typed as `#One` or `one`, stored as `one`.                                                                                                                                                                        |
| **Tack input**      | In the navbar field: a url (`http(s)://`) then tags, `https://example.com #reading #later`. Without a url, the field searches.                                                                                                                            |
| **Query**           | Tags, words (`word:practical`), sites (`site:martinfowler.com`), when they were saved (`saved:week`) and `is:untagged`, combined with and (space), or (`\|`), not (`-`) and parentheses (`lib/tacks/tag-query.ts`); the search box builds one from pills. |
| **Profile**         | `/profile/<username>`: a user's tacks, public to everyone. Owner-only actions (edit, delete, export, import) need a matching login.                                                                                                                       |
| **Tag sidebar**     | Your tags with counts (of the tacks a query finds) beside your tacks; clicking one searches for it, or takes it out of the search.                                                                                                                        |
| **Explore**         | `/explore`: your tags with counts; each can be renamed, or merged into another of your tags.                                                                                                                                                              |
| **Export / import** | A versioned JSON file of your tacks without ids (`lib/tacks/archive.ts`). Import skips tacks you already have (same url and created time).                                                                                                                |

## Layout

```text
pages/                routes only: Next builds every file here as a page or API route
  api/                API handlers (thin: parse the request, call the user, shape the response)
lib/                  everything else, by subdomain (+ unit tests next to the code):
  tacks/              saved links and their tags: tack.ts (Tack, the tack input), tags.ts,
                      archive.ts (export format), tack-repository.ts (MongoDB)
  accounts/           users, sign-up, passwords: account.ts, sign-up.ts, password.ts,
                      account-repository.ts (MongoDB)
  page-content/       a web page's title and text
  identity/           sign-in and sessions (Better Auth, auth.ts), login links, and the limit on
                      wrong passwords (login-limit.ts)
  app/                joins across subdomains, what a person can do: user.ts (UserClass, a
                      signed-in user), visitor.ts (not signed in), types.ts (their interfaces);
                      admin.ts (who may open /admin), analytics.ts (its counts)
  web/                request.ts: puts req.user on API requests and context.user on pages;
                      a request its schema can't parse is a 400 (`tackNextConnect`)
  docs/               the API as documented (api.ts): /docs and /api/openapi are made from it
                      skill.ts: the skill for using tack, at /.well-known/agent-skills
  client/             browser side: api.ts (API calls), useSessionUser.ts
  shared/             mongodb.ts (the connection), database-name.ts (which database)
components/           React components (+ their tests)
test-helpers/         sign-up/login and tack helpers shared by API and browser tests
api-tests/            API tests (Playwright)
e2e-tests/            browser tests (Playwright)
extension/            the Chrome extension, with the site's own tags field: `tagpin-extension` builds it into
                      dist/extension, the folder Chrome loads
scripts/              with-dev-db.mjs (local MongoDB for dev and e2e), doc-check.mts (docs checks) and change-scope.mts (does a push deploy?), copied from devtools
skills/               source of our own agent skills
commands.sh           everyday commands as tagpin-* shell functions (source it)
```

## Common changes

-   **New thing a logged-in user can do:** add a method to the `User` interface (`lib/app/types.ts`)
    and `UserClass` (`lib/app/user.ts`), keep its rules in a pure function in the subdomain that
    owns them with unit tests, add a thin handler under `pages/api/` that parses its request
    (`SCHEMA.parse()`) with the schema that documents it (`lib/docs/api.ts`), and an API test that
    signs up its own user.
-   **New page or UI:** a browser test in `e2e-tests/` first; show owner-only controls from a
    server-computed prop.
-   **New field on a tack:** update `Tack` and `DbTack` (`lib/tacks/tack.ts`, `tack-repository.ts`),
    the converters in `tack-repository.ts`, and the export format in `lib/tacks/archive.ts` (bump
    `ARCHIVE_VERSION` only if old files can't be read).

## Skills

Agent skills for this repo are managed with the [`skills`](https://www.npmjs.com/package/skills) CLI
and installed at project level, like dependencies and a lock file:

-   **Committed:** `skills-lock.json`, which pins every skill (third-party ones to an exact commit),
    and `skills/`, the source of our own skills.
-   **Git-ignored:** `.claude/skills/` (links) and `.agents/skills/` (the installed copies).
    `npx skills install --frozen-lockfile` (`tagpin-skills-install`, also part of `tagpin-install`)
    restores them.

```sh
tagpin-skills            # what's installed
tagpin-skills-install    # restore from skills-lock.json (fresh clone)
tagpin-skills-own        # re-copy our own skills after editing skills/
tagpin-skills-update     # newer third-party versions
npx skills add <owner/repo> -s <skill> -a claude-code   # add a third-party skill
```

### Installed (project level, in `skills-lock.json`)

| Skill               | Source                     | Why we use it                                                                                                                   |
| ------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `tagpin-preview`    | `./skills` (ours)          | Run the app with demo data, take desktop + phone screenshots, put them in the PR.                                               |
| `tagpin-tdd`        | `./skills` (ours)          | Our TDD loop and which test level to pick.                                                                                      |
| `tagpin-secrets`    | `./skills` (ours)          | Secrets in Doppler (`tack`, cross-project ones in `shared`); never print or store a value.                                      |
| `ship-changes`      | `aljorhythm/devtools`      | Commit, push and open the PR to repo conventions (GitHub via `gh`).                                                             |
| `gather-evidence`   | `aljorhythm/devtools`      | Screenshot the page and attach it to the PR as inline evidence.                                                                 |
| `exploratory-farm`  | `aljorhythm/devtools`      | One agent plays several users in a deployed app to find race bugs. Run it when a change touches what users share, not every PR. |
| `dev-loop`          | `aljorhythm/devtools`      | The engineering loop: pick, branch, test first, check, look, ship, keep mergeable.                                              |
| `check-prs`         | `aljorhythm/devtools`      | Where open PRs stand: checks, behind, conflicts, what's next.                                                                   |
| `parallelize`       | `aljorhythm/devtools`      | Run independent parts (repos, files, lookups) at the same time.                                                                 |
| `capture-learnings` | `aljorhythm/devtools`      | Turn a session's lessons into PRs to the skills, docs and memory they belong in.                                                |
| `playwright-cli`    | `microsoft/playwright-cli` | Drive a real browser to look at the app interactively. Automated checks live in `e2e-tests/`.                                   |

Our own skills are **copied** on install, so after editing `skills/<name>/SKILL.md` run
`tagpin-skills-own` and commit `skills-lock.json` (its hash changes). Third-party skills run with
full agent permissions: read a skill before adding it.

### Considered, not installed

| Skill                                               | Why not (yet)                                  |
| --------------------------------------------------- | ---------------------------------------------- |
| A `tack-typescript` conventions skill (like yat6's) | Now possible on TS 5.9 / Next 16; still to do. |
| `gws-*` (Google Workspace)                          | tack doesn't use Google Sheets.                |
