# How tack runs on Railway

One service, built from the [Dockerfile](../Dockerfile), always on. Why:
[ADR 0005](adr/0005-lean-deploys-on-railway.md).

**A push to `main` deploys.** Railway sees it on GitHub, with no token or workflow of ours. It:

1. builds the Dockerfile (builds are free);
2. runs `node scripts/pre-deploy.mts` in the new build, with prod's settings: it starts the app
   there and checks it. If a check fails, the deploy stops and the old build goes on serving;
3. starts the new build, waits for `/api/health` to answer, and sends visitors to it.

`main.yml` ("prod runs main") waits for that and checks tack from outside.

## Settings

In the project's `production` environment (keep that name: it's how tack knows it's prod).

| Where                | Setting            | Value                                            |
| -------------------- | ------------------ | ------------------------------------------------ |
| Settings, Source     | Repo and branch    | `aljorhythm/tack`, `main`                        |
| Settings, Source     | Wait for CI        | off: `main.yml` waits for the deploy             |
| Settings, Networking | Public address     | Generate Domain                                  |
| Settings, Deploy     | Pre-deploy command | `node scripts/pre-deploy.mts`                    |
| Settings, Deploy     | Healthcheck path   | `/api/health`                                    |
| Settings, Deploy     | Serverless         | off: the first visit after a quiet spell can 502 |

Leave **PR environments** off. If one is ever made it uses the database `tack-preview`, not prod's
(`lib/shared/hosted-as.ts`).

**Variables:** `MONGODB_URI`, `AUTH_TOKEN_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
Doppler `tack/prd` holds the originals: change one there first, then here, which redeploys.

**In GitHub:** the repo variable `PROD_URL`, the public address. `main.yml` does nothing without it.

```bash
gh variable set PROD_URL --repo aljorhythm/tack --body https://<address>
```

## Moving from Vercel (once)

1. Merge the pull request that adds this page **before** making the Railway service: code from
   before it doesn't know Railway's `production` is prod, and would leave password sign-up open.
2. Copy `MONGODB_URI` and `AUTH_TOKEN_SECRET` from the Vercel project's settings to Doppler
   `tack/prd`. If Vercel won't show the secret, make a new one (`openssl rand -hex 32`): it logs
   everyone out.
3. On Railway's Hobby plan, make a project from the GitHub repo, with the settings and variables
   above. The first deploy fails if it starts before they're in: deploy again.
4. Add the new address to Google's client ([google-sign-in.md](google-sign-in.md)) and set
   `PROD_URL`.
5. Sign in, open your profile, and save a tack.
6. Disconnect the Vercel project from GitHub, or delete it. Then `vercel.json` can go: until then it
   stops Vercel from deploying by itself.

The database doesn't move: it's the same MongoDB Atlas cluster. Its network access list has to let
Railway in; Hobby has no fixed address, as Vercel hadn't.

## Going back, and redeploying

On the service's Deployments page: **Rollback** on an earlier deployment (its image and variables;
Hobby keeps images for 72 hours), or **Redeploy** on the latest. For anything older, revert the
commit on `main`.

## Cost

$5 a month, with $5 of use included. Memory is most of it: tack used 130 MB idle and 410 MB at most
under the whole test suite, about $2 to $4 a month at $10 per GB. Past $5 the extra is billed. Set
an email alert on the workspace's Usage page. A hard limit (at least $10) takes tack offline when
it's reached.
