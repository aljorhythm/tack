# How tagpin runs on Railway

One service, built from the [Dockerfile](../Dockerfile), always on. Why:
[ADR 0005](adr/0005-lean-deploys-on-railway.md).

**A push to `main` deploys,** through `main.yml`: it runs every test a PR runs (it calls `pr.yml`)
and stops if one fails, copies the variables (below), then tells Railway to deploy that commit
(`railway redeploy --commit`). Railway doesn't deploy a push by itself: the service has no deploy
trigger (seen 2026-12-30). A push doesn't deploy when only documentation, agent tooling or git hooks
changed since the commit prod runs (`scripts/change-scope.mts` decides, from `sha` in
`/api/health`); in doubt it deploys. Railway then:

1. builds the Dockerfile (builds are free);
2. runs `node scripts/pre-deploy.mts` in the new build, with prod's settings: it starts the app
   there and checks it. If a check fails, the deploy stops and the old build goes on serving;
3. starts the new build, waits for `/api/health` to answer, and sends visitors to it.

`main.yml` ("prod runs main") waits for that and checks tagpin from outside.

## Settings

The project `tagpin` (id `6e4399b1-24ee-4db8-ad95-76cdcc4c62b3`), its environment `production` (keep
that name: it's how the app knows it's prod) and its one service `tagpin` (`main.yml` deploys it by
its id, `aa96ddf7-4eba-4450-b15a-b95efed9874b`), at https://tagpin.app. Its pages are under
`https://railway.com/project/6e4399b1-24ee-4db8-ad95-76cdcc4c62b3`, e.g. `/settings/tokens`.

| Where                | Setting            | Value                                            |
| -------------------- | ------------------ | ------------------------------------------------ |
| Settings, Source     | Repo and branch    | `aljorhythm/tagpin`, `main`                      |
| Settings, Networking | Public addresses   | `tagpin.app` (below), and Railway's own          |
| Settings, Deploy     | Pre-deploy command | `node scripts/pre-deploy.mts`                    |
| Settings, Deploy     | Healthcheck path   | `/api/health`                                    |
| Settings, Deploy     | Serverless         | off: the first visit after a quiet spell can 502 |
| Settings, Build      | Dockerfile path    | `Dockerfile`                                     |

Leave **PR environments** off. If one is ever made it uses the database `tack-preview`, not prod's
(`lib/shared/hosted-as.ts`).

**Variables:** `MONGODB_URI`, `AUTH_TOKEN_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and,
if there's an admin, `ADMIN_EMAIL`, and for the Telegram bot, `TELEGRAM_BOT_TOKEN`. **Never edit
them in Railway.** Doppler `tagpin/prd` holds them, and `main.yml`'s `deploy` job copies them to
Railway before each deploy, setting only what differs. To redeploy, or after changing one in
Doppler, run `main.yml` by hand (`gh workflow run main.yml --repo aljorhythm/tagpin`): it deploys
`main` without running the tests, so check that `main`'s last run is green first.

-   `AUTH_TOKEN_SECRET` signs login cookies and the 15-minute tokens scripts get from API keys
    (product.md, 2026-12-23). Any long random string, kept the same: changing it logs everyone out
    and ends every such token. Made on 2026-12-30 for the move, as the one Vercel had wasn't kept;
    to make a new one without seeing it:
    `openssl rand -hex 32 | tr -d '\n' | tagpin-doppler prd secrets set AUTH_TOKEN_SECRET --silent`.
-   `ADMIN_EMAIL` is the Google account that may open `/admin`, and nobody can without it. It asks
    for the value, so it isn't in your shell's history:
    `tagpin-doppler prd secrets set ADMIN_EMAIL --silent`. Taking it out of Doppler leaves Railway's
    copy: to have no admin, delete it in Railway too.
-   `TELEGRAM_BOT_TOKEN` is `@tagpin_bot`'s, from [BotFather](https://t.me/BotFather); settings show
    "Connect Telegram" only with it. After each deploy `main.yml` tells Telegram where to post the
    bot's messages (`scripts/telegram-webhook.mts`). For a new one (BotFather's `/revoke`):
    `tagpin-doppler prd secrets set TELEGRAM_BOT_TOKEN --silent`, then run `main.yml` by hand. To
    switch the bot off, delete it in Doppler and in Railway.
-   `MONGODB_URI` uses a database user of its own, made in Atlas for Railway on 2026-12-30.

**The token:** `RAILWAY_TOKEN` in Doppler `tagpin/prd` is a **project token** for tack's
`production`, made at `/settings/tokens` above. It reaches that environment and nothing else, which
is why the workflow names no project or environment. Not yat6's `RAILWAY_TOKEN` (its own project
only), nor the workspace token `RAILWAY_API_TOKEN` in Doppler `owner/prd`, which reaches every
project in the workspace.

**In GitHub:** the repo variable `PROD_URL`, the public address. `main.yml` does nothing without it.

```bash
gh variable set PROD_URL --repo aljorhythm/tagpin --body https://tagpin.app
```

## Making the project (done 2026-12-30, with the CLI)

Logged in as the owner (`railway login`), from a folder outside the repo so nothing is linked in it:

```bash
railway init --name tagpin                                                # project + production
railway add --service tagpin --repo aljorhythm/tagpin --branch main         # the service, from GitHub
railway service source connect --repo aljorhythm/tagpin --branch main --service tagpin
railway domain --service tagpin                                           # the public address
```

The deploy settings have no CLI command: they went through the API, with `railway api` and the
`serviceInstanceUpdate` mutation (input `dockerfilePath`, `preDeployCommand` as a list,
`healthcheckPath`, `sleepApplication: false`). Railway has no "Dockerfile" builder value: it builds
from a Dockerfile whenever it finds one, and the service still says `RAILPACK`. A new service
deploys `main` at once, before it has variables, so its first deploys fail at the pre-deploy check.
The API listed no deploy trigger for the service, and indeed a push doesn't deploy by itself:
`main.yml` deploys them.

## Moving from Vercel (once)

1. Merge the pull request that adds this page **before** making the Railway service: code from
   before it doesn't know Railway's `production` is prod, and would leave password sign-up open.
2. Copy `MONGODB_URI` and `AUTH_TOKEN_SECRET` from the Vercel project's settings to Doppler
   `tagpin/prd`. If Vercel won't show the secret, make a new one (`openssl rand -hex 32`): it logs
   everyone out.
3. On Railway's Hobby plan, make a project from the GitHub repo, with the settings and variables
   above. The first deploy fails if it starts before they're in: deploy again.
4. Add the new address to Google's client ([google-sign-in.md](google-sign-in.md)) and set
   `PROD_URL`.
5. Sign in, open your profile, and save a tack.
6. Disconnect the Vercel project from GitHub (done 2026-12-30, in the project's Settings, Git), then
   delete `vercel.json` (done).

The database doesn't move: it's the same MongoDB Atlas cluster. Its network access list has to let
Railway in; Hobby has no fixed address, as Vercel hadn't. The `0.0.0.0/0` entry there was made by
**Vercel's Atlas integration** ("Required for your Cluster(s) linked to Vercel"): removing the
Vercel project or that integration may delete it, and cut Railway off. Check Atlas's Network Access
right after, and add the entry back if it's gone.

Two mistakes from the move, to avoid the next time a deployment changes address or database:

-   **The checks compare only the database's name.** Prod's first `MONGODB_URI` in Doppler was the
    preview cluster's, and every check passed, as the database is named `tack` on both. Prod ran on
    preview data for its first hour (2026-12-30) until the owner saw it. The preview URI is now in
    `tagpin/stg`.
-   **"Prod runs this commit" is true before a redeploy is up.** A redeploy for a changed variable
    has the same commit, so `main.yml`'s check passed against the old build.

Seen on 2026-12-30: the pre-deploy command runs as written, and Railway's proxy keeps the headers a
login needs. Not yet seen: a failed pre-deploy leaving the old build serving, as it should.

## The domain, tagpin.app (2027-01-02)

Bought at Porkbun, on the owner's account. What was done, in order:

1. **Before:** no DNS records at Porkbun (its DNS is run by Cloudflare), and its name servers
   refused to answer for the domain, so a lookup failed (`SERVFAIL`). Railway's service had one
   address, `tack-production.up.railway.app`.
2. **The code first:** sign-in allows both addresses
   ([#318](https://github.com/aljorhythm/tack/pull/318), `lib/identity/allowed-hosts.ts`), deployed
   before the domain was added.
3. **Railway:** the service's Settings, Networking, **Custom Domain**: `tagpin.app`, port 8080 (the
   one it detected). It answered with the two records below. The old address stays beside it.
4. **Porkbun:** Domain Management, the domain's **DNS**, **Add record**, twice, each with the TTL it
   offers (600). Both answered in public DNS within a minute:

    | Type    | Host              | Value                                                      |
    | ------- | ----------------- | ---------------------------------------------------------- |
    | `ALIAS` | (blank: the root) | `7s2na506.up.railway.app`                                  |
    | `TXT`   | `_railway-verify` | `railway-verify=…`, the text Railway shows for this domain |

    Railway asks for a `CNAME` at the root. A root can't have one, so Porkbun's `ALIAS` does its
    job.

5. **Checked:** Railway verified the domain and had its certificate within two minutes. Then the
   deploy's checks passed at the new address, `http://` redirects to `https://`, and Google sign-in
   starts at both addresses, each to come back to itself:

    ```bash
    node scripts/check-deployment.mts https://tagpin.app --database tack --wait 0
    railway domain status tagpin.app --service tagpin   # the records, and the certificate
    ```

6. **Google:** the new redirect url on the sign-in client, and the consent screen's name, home page
   and privacy policy ([google-sign-in.md](google-sign-in.md)).
7. **GitHub:** `PROD_URL` set to `https://tagpin.app` (the command above), so `main.yml` checks each
   deploy there.
8. **Google's proof that the domain is ours:** `tagpin.app` is a domain property in
   [Search Console](https://search.google.com/search-console), verified by a TXT record on the root
   at Porkbun (`google-site-verification=…`, TTL 600). Keep the record: without it the proof lapses.
   Google's consent screen needs it before it shows the app's name
   ([google-sign-in.md](google-sign-in.md)).
9. **The old address is given up:** the owner decided the same day that nothing needs it. First the
   code, so that sign-in answers at `tagpin.app` only, then the address itself in Railway's
   Settings, Networking, and last its redirect url and authorised domain at Google.

## Going back, and redeploying

On the service's Deployments page: **Rollback** on an earlier deployment (its image and variables;
Hobby keeps images for 72 hours), or **Redeploy** on the latest. For anything older, revert the
commit on `main`.

## Cost

$5 a month, with $5 of use included. Memory is most of it: the app used 130 MB idle and 410 MB at
most under the whole test suite, about $2 to $4 a month at $10 per GB. Past $5 the extra is billed.
Set an email alert on the workspace's Usage page. A hard limit (at least $10) takes tagpin offline
when it's reached.
