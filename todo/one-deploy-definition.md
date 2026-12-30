---
status: next
---

# Preview and production deploy from one definition

[`main.yml`](../.github/workflows/main.yml) (the preview, then tests against it) and
[`prod-deploy.yml`](../.github/workflows/prod-deploy.yml) repeat the same steps: checkout, Node,
install, secrets from Doppler, the Vercel CLI, `vercel pull`, `vercel build`, `vercel deploy`. Only
three things differ: the Vercel environment, `--prod`, and the GitHub environment. Copies drift:
already only production checks which commit `/api/health` reports, and only production passes the
Google client.

-   **Also wrong today:**
    -   Both install `vercel@latest`, with no version, so a new release can change a deploy with no
        commit here.
    -   The preview builds twice (`tack-build`, then `vercel build`), and production builds a third
        time.
-   **The plan:**
    -   A composite action, `.github/actions/vercel-deploy`. Input: `preview` or `production`.
        Output: the URL. It pins the CLI, pulls, builds, deploys, and waits until `/api/health`
        reports the commit, for previews too. Secrets stay per GitHub environment: each job reads
        Doppler before calling it.
    -   A composite action rather than a reusable workflow, so the preview can deploy inside the
        test job while the browsers install.
    -   Drop `tack-build` from `main.yml`: `vercel build` builds.
    -   What stays in the workflows on purpose: production's Google client and its sign-in check,
        and removing the preview afterwards.
-   **Rejected: promoting the tested preview to production.** Vercel rebuilds a promoted preview
    with production variables, so it neither saves time nor ships the tested build.
-   **Testing:** the Preview and Production environments allow only `main`, so the change can't run
    before it merges. Keep the pull request small and watch its first run on `main`.
