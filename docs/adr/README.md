# Architecture decision records

One file per significant decision, in
[Michael Nygard's format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions):
Context, Decision, Consequences. A record starts as **Proposed** and becomes **Accepted** once
agreed. An accepted record is never rewritten: a new one supersedes it. Copy
[template.md](template.md) to add one.

Product decisions, such as tags having no spaces, stay in [product.md](../../product.md). A record
here is for a technical choice that's expensive to reverse: storage, hosting, sign-in, how the app
is built and deployed.

-   [0001](0001-record-architecture-decisions.md): Record architecture decisions. Accepted.
-   [0002](0002-api-reference-from-zod-schemas.md): Make the API reference from zod schemas, not
    from inferred types. Accepted.
-   [0003](0003-previews-use-their-own-database.md): Previews start on a new database,
    `tack-preview`. Accepted.
-   [0004](0004-tack-is-its-own-oauth-server.md): tack is its own OAuth server, for `/api/mcp` only.
    Accepted.
-   [0005](0005-lean-deploys-on-railway.md): tack runs on Railway, and a deploy doesn't repeat the
    PR's tests. Accepted.
-   [0006](0006-main-runs-the-tests-before-a-deploy.md): `main` runs the tests again, before it
    deploys. Accepted.
