# Contributing to tagpin

Thanks for looking at tagpin. It's a small project that one person reviews, so these few rules keep
your time and theirs from being wasted. They're for contributors from outside the project.

## Ask first

Before you write code, say what you'd like to change in an issue: a comment on an existing one, or a
new one. Wait for a yes from the maintainer, [@aljorhythm](https://github.com/aljorhythm). A pull
request nobody agreed to may be closed without a review, however good it is.

A typo or a broken link needs no asking.

## What's wanted

-   [todo/](todo/README.md) is the current list of work, one file per item. If an issue and a file
    there disagree, the file is right.
-   [product.md](product.md) has the decisions already made, with why. If your change goes against
    one, say so when you ask.

## What a pull request needs

1.  **One concern,** in one commit, on the latest `main`.
2.  **A test that failed before your change.** [development.md](development.md) says which kind goes
    where.
3.  **`tagpin-check` passing:** types, lint and unit tests at 100% coverage. If you changed a page
    or an endpoint, `tagpin-e2e` with its test file too. Neither needs any secrets. The
    [README](README.md#contribution) has the setup.
4.  **The template filled in,** with a link to where the change was agreed, and what you ran and
    saw.
5.  **Screenshots if it changes what people see,** on desktop and phone, with made-up data.

## Using AI

AI tools are welcome, with a person behind them:

-   Say in the pull request that you used one.
-   Read and understand the change, and run it, before you open the pull request.
-   Answer review comments yourself.

Pull requests sent in bulk to many projects, or with nobody answering, are closed.

## What to expect

-   The checks don't start by themselves on your first pull request: the maintainer looks at it and
    starts them.
-   Merging puts the change on the live site, so only the maintainer merges.
-   There's no promised time for an answer. If two weeks go by, a reminder is fine.

## Security problems

Please don't describe one in an issue or a pull request: both are public. Report it privately with
[Report a vulnerability](https://github.com/aljorhythm/tagpin/security/advisories/new).
