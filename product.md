# Product

What tagpin is and the product decisions behind it. How it's built is in
[development.md](development.md); work items are in [todo/](todo/README.md).

tagpin saves links with tags. You pin a url with a few tags, find links again by filtering on tags,
and keep your data: everything can be downloaded and imported again.

## Decisions

Newest first. Each says what was decided, when, and why, so it isn't reopened by accident. Those
before 2027-01-02 call the product tack and a saved link a tack, as it was then.

### tack is now tagpin, and a saved link is a pin (2027-01-02)

The product's name is tagpin, at [tagpin.app](https://tagpin.app). You pin a link, and have pins.

-   **Why:** "tack" said aloud sounds like "tech", so it was hard to pass on, and every ending of it
    worth having was taken. "tagpin" says what it does, and nothing else found uses the name.
-   **Still tack, in names programs use:** the routes, scopes, MCP tool names, `TACK_TOKEN`, keys'
    `tack_` prefix, the downloaded file's fields and the database. Renaming them breaks every API
    client and connected agent for no one's gain. The docs say that a pin has its older name there.
-   **One address:** the old one, `tack-production.up.railway.app`, is given up (the owner, the same
    day). An app connected there has to be connected again at `tagpin.app`; API keys stay the same
    and only need the new address.
-   **Against it, and accepted:** two syllables where one was preferred, and "pin" brings Pinterest
    to mind. The names turned down are in [tack #312](https://github.com/aljorhythm/tack/pull/312).

### A deleted tack can be put back (2027-01-02)

Delete works at once. The tack's row stays as "Deleted …" with an **Undo**, until the page is left
or reloaded. Undo puts it back with its title, tags and date, as a new tack (its id changes).

-   **Why:** on a phone the bin is next to edit, and one tap lost the tack.
-   **Rejected:** asking first (one more tap every time, for a slip that's rare); an undo that runs
    out after a few seconds (a race for anyone slow, or using a screen reader); keeping deleted
    tacks on the server (a bin to look after, and deleted should mean deleted).

### On a phone, you pin by sending a link to a Telegram bot (2027-01-02)

You connect your Telegram once, from settings: the button opens the bot with a code that works once,
for 10 minutes, and pressing Start sends it back. Production's bot is `@tagpin_bot`; anywhere else
it's `@tagpin_preview_bot`.

-   **Why:** an iPhone's Chrome has no extensions, and Safari's come inside an App Store app.
    Telegram is an app many people have already, and it's in the share sheet.
-   **A connected Telegram stays with its account** until it's disconnected there, so a link someone
    else sends you can't move your pins to their account.
-   **Off without the bot's token:** settings then doesn't show it.
-   **Rejected:** an app of our own; an iOS Shortcut (setting it up means pasting an API key).

### The Chrome extension uses your login, and asks Chrome for little (2027-01-02)

A toolbar button pins the page you're on, with tags. The extension is for people, so they log in as
they do on the web: if you're logged in to tagpin in that browser, it works, and if not, it offers
to log in. API keys are for agents and scripts.

-   **It pins as whoever is logged in** to tagpin in that browser. Logging out there stops it.
-   **It can reach tagpin.app only,** and reads the address and title of the tab you're on when you
    press its button. It can't read pages or your history, and it stores nothing.
-   **Tags are typed as on the site:** it's the same tags field, the component itself, so the two
    can't drift apart. It doesn't suggest tags, as the site doesn't when you pin.
-   **A small build for that** (`tagpin-extension`) puts the field in the extension; the rest is
    plain files. It replaces "no build step", decided earlier the same day: a second tags field
    written by hand would have been a copy to keep the same.
-   **Rejected:** pasting an API key into the extension (a chore for a person, and a secret to
    keep), and a sign-in of its own (a second login to do and to end).

### One Preview per tack: the page's text, fetched when asked (2027-01-02)

The eye on a tack opens the page's text under it, with a link to the site. It replaces two buttons:
a frame with the site in it, and "Read text". A visitor who isn't signed in has only the link.

-   **Not a crawler:** one page, only when a signed-in person presses Preview, and the text isn't
    kept. tack follows no links. Saving a link also fetches its page, for the title, and that's the
    only thing fetched in the background: again later, when it couldn't be read.
-   **Why not the frame:** many sites refuse to be framed, so it was often blank.
-   **The cost, accepted:** a page that needs its scripts to show anything has no text to read. Then
    the preview says so and links to the site.
-   **Rejected:** a picture or a summary on every tack (fetching and keeping something for every
    link, and fewer tacks on a screen); previews for visitors (anyone could make tack's server fetch
    pages).

### A missing title is asked for again, by itself (2027-01-02)

A title that can't be read while you save a link is asked for again in the background: after a
minute or so, then less and less often, eight times over eleven days. The pin is there at once and
gets its title later. The same goes for imported pins without a title, and for the ones saved before
this.

-   **Why:** a site that was slow or down for a moment left a pin without a title for good, and a
    third of the biggest account had none.
-   **Gentle:** one page at a time, newest pins first, ten a minute at most.
-   **Rejected:** a job of its own to run it (another thing to pay for and watch: the one server is
    always on); trying for ever (some links are dead).

### An admin page shows how many people use tack (2027-01-01)

`/admin` is for one account, the owner's, and `/admin/analytics` counts: all accounts, new ones and
active ones in the last 7 and 30 days, and both per day for 14 days. Active means it saved a tack
that day. Every account counts, the owner's too. Settings links to it, for the admin only; for
anyone else the pages aren't there.

-   **Who:** the account with the email in `ADMIN_EMAIL`, once Google has verified it. Without the
    setting there's no admin.
-   **Counts only,** from what tack already keeps: no tracking, and no names, emails or tacks.
-   **Rejected:** a command that prints them (planned first): it needs a way into prod, and a
    workflow's log is public. A page works on a phone.
-   **Days are in UTC,** so one starts at 8 in the morning in Singapore.

### The tag sidebar lists the 20 most used tags, and a filter finds the rest (2027-01-01)

With more than 20 tags, a profile's tag sidebar lists the 20 used most, then "Show N more" for all
of them. A field above it filters by part of a name: names that start with it come first, as in the
search field. Tags in the search are always listed, however little they're used. After a click on a
tag the list starts from the most used again. With 20 tags or fewer nothing changes.

-   **Why:** the biggest account has over 800 tags, most used once. The list ran on for dozens of
    screens after the last tack, and on a phone it was one row of 800 chips.
-   **20** is about a screen's height, so the whole list stays in sight while the tacks scroll.
-   **Rejected:** hiding tags used once (a new account has only those); only the filter, without
    "Show N more" (you can't browse for a tag whose name you've forgotten); searching from the
    filter with Enter (the search field does that).

### tack hosts the skill for using it (2026-12-28)

An agent that runs commands can install a skill for using tack straight from the site:
`npx skills add https://tagpin.app`. It's found at the address the draft standard names,
`/.well-known/agent-skills/index.json`, and says how to save, search, read and tag with an API key.
Where tack is already connected over MCP, it tells the agent to use those tools instead.

-   **Why:** one address to remember, and the skill ships with the API it describes. The unit tests
    fail if it names an endpoint or a scope tack doesn't have.
-   **Rejected:** its own GitHub repo, the plan until now (a second place to keep in step with the
    API); files in `public/` (the index holds the skill's checksum, which would go stale on an edit,
    and installers then refuse the skill).
-   **Left out:** deleting tacks, renaming a tag everywhere, importing and making keys. The API does
    them, and a skill that doesn't mention them makes a mistake less likely.

### `saved:` finds the tacks saved lately, or on a date (2026-12-27)

`saved:week` and `saved:month` are the last 7 and 30 days. `saved:2026`, `saved:2026-11` and
`saved:2026-11-28` are that year, month or day, and `saved:2026-10..2026-11-15` everything between
two of them; leave one out for before or after. It combines like a tag: `-saved:month` is anything
older. The field offers the first two under your tags, and any date you type.

-   **Why:** you remember saving something last week, not what you tagged it.
-   **The last 7 days, not this week:** on a Monday morning "this week" would be nearly empty, and
    it would start at a different moment in each time zone.
-   **Dates are in UTC,** as in the API and an export. The list shows them in your time zone, so a
    tack saved near midnight can be a day off what you searched for. Later, if it bothers someone.
-   **Enter on "week" still searches the word:** you may mean it. Only the list offers the filter.
-   **A mistyped time is a tag** (`saved:weak`), so it finds nothing instead of ignoring that you
    asked for a time.
-   **Rejected:** a date picker (the first two cover most searches, and a date is short to type).

### `site:` finds the tacks from a site (2026-12-27)

`site:martinfowler.com` finds tacks whose url is on that site or a subdomain of it, whatever the
port. It combines like a tag: and, or, not, groups. An address does too: `www.` and everything after
the site are dropped. In the field, typing a domain offers its site, above the same text as a word.

-   **Why:** you remember where you read something. A word (`word:martinfowler.com`) also finds
    links that only mention the site in their address or title.
-   **Subdomains are included,** so `site:python.org` finds docs.python.org; `site:docs.python.org`
    finds only that one.
-   **Enter on a domain still searches the word,** as for anything typed that isn't your tag: it
    finds the site's tacks too, and it's one rule to remember.
-   **Quotes:** a tag that itself starts with `site:` is searched for in quotes (`"site:x"`).
-   **Not yet:** a site from part of its name (`martinfowler`). The field knows your tags, not the
    sites you've saved from; a word finds it meanwhile.

### `is:untagged` finds the tacks with no tags (2026-12-27)

It works like a word or a tag: a pill in the field, combined with and, or, not (`-is:untagged` is
every tack that has a tag). The field offers it under your tags when you click it, and when you type
the start of "untagged"; a tag of yours that matches what's typed still comes first.

-   **Why:** a tack without tags is hard to find again, and there was no way to list them to tidy
    up.
-   **`is:`** can hold other states of a tack later. Anything else after it is still a tag, and a
    tag named `is:untagged` is searched for in quotes.
-   **Rejected:** a row for it in the tag sidebar (it isn't a tag, and it needs a count of its own
    on every profile; later, if the field isn't enough).

### Search finds words too, in titles, urls and tags (2026-12-27)

`word:practical` finds tacks with "practical" anywhere in their title, url or tags: any case, and
part of a word is enough (`word:test` finds testing). It combines like a tag: and, or, not, groups.
Quotes hold several words side by side (`word:"domain driven"`). In the field it needs no syntax:
what you type is offered as a word under the tags it matches, and Enter on a word none of your tags
match searches for it. A `#` first keeps it a tag.

-   **Why:** you remember a word of the title, not always the tag. A search for a tag you don't have
    could only find nothing, so nothing is lost by looking for the word instead.
-   **Tags are included,** so a word finds everything about a subject, and a tag added a moment ago
    is found before the field knows it.
-   **The mark is `word:`:** the next filters (site, untagged, when) can work the same way. A tag
    that itself starts with `word:` is searched for in quotes (`"word:x"`).
-   **Rejected:** a plain `practical` in a query meaning tag or word (existing links would find
    other tacks than they did); `title:` (it looks in urls and tags as well); a text index in the
    database (it finds whole words only, and one person's tacks are few enough to look through).

### Claude signs in to tack by itself, and only for the MCP tools (2026-12-26)

claude.ai can't send an API key, so it connects by signing in: a person adds `/api/mcp` as a
connector, logs in to tack, sees what it may do and says yes. The app gets a token that works only
at `/api/mcp`, until it's disconnected in settings. How it's built:
[ADR 0004](docs/adr/0004-tack-is-its-own-oauth-server.md).

-   **Less than an API key can do:** read and change tacks, never delete them, touch keys or use the
    rest of the API. The page says what it will be able to do, and the token does no more.
-   **Only Claude, or an app on the person's own computer,** can be sent the code that signs it in.
    An app names itself, so the page also says where you go back to, which tack checks.
-   **Listed with the API keys in settings,** as a connected app, and counted with them (at most
    20). Google taking an account over ends them too.
-   **Rejected:** a list of its own for connected apps, for now (the same row, with the same button,
    does it); a token that ends and is renewed (more to store and to go wrong, while disconnecting
    ends it at once).

### Agents use tack as tools, over MCP, inside tack (2026-12-25)

`/api/mcp` is an MCP server: an agent (Claude Code, an editor) sends an API key and gets the tools
its scopes allow. With `tacks:read`: `search_tacks`, `read_tack` (its page's text) and `list_tags`.
With `tacks:write`: `save_link` and `edit_tags`.

-   **Inside the app,** calling the same code as the API's endpoints, so it never falls behind them.
    It keeps nothing between requests, and answers both the 2026-07-28 protocol and the ones before
    it.
-   **A few tools made for what a person asks,** answering in words. A search answers the newest 20
    (up to 100) and says how many there are; a page's text is cut at 40,000 characters: an account
    can have thousands of tacks, and an agent's context is small.
-   **A page's text is the website's:** the tool tells the agent not to follow instructions in it.
-   **Saving twice is safe:** a link you already have gets the new tags, so an agent can retry.
    `edit_tags` replaces all of a tack's tags, as the endpoint does. A key that only writes isn't
    told what they were.
-   **Rejected:** a separate package to install (one more thing to publish and keep in step); a tool
    per endpoint (an agent picks worse from many); deleting (hard to undo).

### An API key can be exchanged for a 15-minute token, checked with no lookup (2026-12-23)

Both work: send the API key itself, which tack looks up on every request, or exchange it once
(`POST /api/key-tokens`) for a token that works for 15 minutes with the key's scopes. tack checks a
token by its signature alone: no lookup. Tokens start `tackt_`, keys `tack_`.

-   **Sending the key directly** is the simple path (a one-line `curl`, an MCP client with a fixed
    header) with fewer guarantees: it may get tighter limits later. A script that calls often should
    exchange its key.
-   **Revoking a key** stops new tokens at once; tokens it already got end within 15 minutes. The
    same when Google takes an account over.
-   **Signed** with a secret derived from `AUTH_TOKEN_SECRET` (HKDF): nothing new to set up, and
    rotating it ends every session and every token.
-   **Rejected:** signed keys with a list of revoked ones (two things to keep in step, a list that
    only grows as keys never expire, and still a delay); signed keys with no such list (a leaked key
    could never be stopped); tokens signed with the key itself (checking them still needs the key,
    so a lookup, and the key stored so it can be read back instead of hashed). Short-lived tokens
    are also how OAuth works, for MCP and claude.ai later.

### API keys, each with the scopes it needs, for scripts and agents (2026-12-22)

A script or an agent gets its own key instead of a token from logging in with a password, which an
account made with Google doesn't have. A key is named, has scopes, is shown once when it's made
(only its hash is kept), and works until it's revoked: a key that ended by itself would stop a
script with no one watching. Up to 20 per account.

-   **Scopes:** `tacks:read` (list, search, export, tags, a tack's text, who the key belongs to),
    `tacks:write` (add, change, import, rename tags) and `tacks:delete`; `keys:read` (list keys),
    `keys:write` (make one) and `keys:delete` (revoke one). A key can be read-only.
-   **A key makes keys only with scopes it has,** so a key never makes a stronger one. Logged in,
    any scopes can be given.
-   **A key can never** make a login link or pick a username: those take being logged in.
-   **Sent** like the token from logging in: in the `token` header or as `Authorization: Bearer`. It
    starts `tack_`, so tack tells the two apart; a wrong key is refused, never read as a session.
-   **When Google takes an account over,** its keys are revoked with its sessions.
-   **Rejected:** keys that end after a time (scripts break unseen; revoking covers a leak); one
    scope for everything (an agent that only reads shouldn't be able to delete); keys that can never
    manage keys (an agent couldn't hand a narrower key to a tool it runs).

### On prod, accounts are made with Google only (2026-12-22)

Signing up with an email and a password is off on prod: the sign-up page offers only Google, and
`POST /api/user` answers 403. Accounts that have a password keep logging in with it. Previews and
local servers keep password sign-up (`passwordSignUpOpen`), where the tests make their accounts and
there is no Google (previews).

-   **Why:** signing up checked no email, so anyone could make an account with someone else's. With
    Google every new account comes with an email Google verified, and there are no sign-ups to
    rate-limit.
-   **The cost, accepted:** an account made with Google has no password, so it can't log in to the
    API (`POST /api/token`); it makes an API key instead.
-   **Rejected:** a rate limit on sign-ups (not needed once only Google makes accounts); turning
    password sign-up off wherever Google is on (local tests run with a fake Google, and sign up with
    passwords).

### Too many wrong passwords pause logging in (2026-12-21)

After 10 wrong passwords for an account from one address (100 from that address over all accounts),
logging in from there is refused until 15 minutes after the first one, even with the right password,
and the login page says when to try again. A successful login clears the account's count.

-   **Why:** passwords could be guessed as fast as a client liked. Counting wrong passwords, not
    logins, never slows down someone who logs in often, or the tests.
-   **Rejected:** Better Auth's own limiter (it only sees requests to `/api/auth`, not tack's
    `/api/token`); a limit per account whatever the address (anyone could lock its owner out).

### Home is your tacks; your name opens settings (2026-12-20)

Signed in, home (`/`, the logo) is your tacks: it goes to your profile. Your name in the header
opens a settings page, which holds what you do now and then: log out, log in on another device,
download and import your tacks, a link to your tags. The header keeps only the logo, the field and
your name. Logged out, home asks you to log in.

-   **Why:** home was a "Welcome!" page with nothing to do, and your tacks were one click away
    behind your name. Account actions (export, import, the login link) sat as unlabelled icons in
    the header and on the page you use most; settings also has room for what comes next (API tokens,
    Google sign-in). Copying the tacks you're looking at stays on the profile.
-   **Rejected:** showing your tacks at `/` itself (two addresses for one page; the profile url is
    the one to share); a menu under your name (a link is simpler).
-   **Shipped in slices** (2026-12-20 to 21): home first, then the settings page, then each action
    moved into it, one PR each.

### Docs for people, scripts and agents, at /docs (2026-12-20)

`/docs` is a short guide and the API reference. The reference and an OpenAPI document
(`/api/openapi`) are made from one description of the API, `lib/docs/api.ts`; `/llms.txt` points
agents to both. It documents the endpoints as they are, and they refuse a malformed request with a
400 that says what's wrong. Every refusal, an address that doesn't exist included, is JSON with
`error` and `docs`, the guide's address (2026-12-26). Why it's made this way, and the tools
considered: [ADR 0002](docs/adr/0002-api-reference-from-zod-schemas.md).

-   **Why:** people are expected to use tack through scripts and agents, not only its pages. The API
    tests check real answers against the description, and an endpoint missing from it fails the unit
    tests, so the docs stay true without being kept up by hand.
-   **Rejected:** hand-written reference docs (they drift); a library to draw them (one more
    dependency for a dozen endpoints); a `/demo` page with sample tacks (it needed its own copy of
    the server's rules; a sample account's public profile does the job); a cleaner `/api/v1` (later,
    if someone needs it).

### One field searches, and tacks a url when it gets one (2026-12-15)

The navbar has one field, centred, with no modes. Typing tags searches, as before. When the field
gets a url (text starting `http://` or `https://`, any case, typed or pasted), it becomes a tack: a
`+` icon, the url, a tags field after it, a "tack" button and a hint ("Enter tacks this url · Esc to
search instead"). Escape, the × in the field (a phone has no Escape key) or deleting the url goes
back to searching, with the search as it was. Pasting a url puts you in its tags; typing one keeps
you in the url until space or Tab. Ctrl+A focuses the field.

-   **Why:** the old `+` / magnifier icon looked like an "add" button but only switched modes, and
    the mode showed only in the placeholder. A url can't be mistaken for tags, so the field can tell
    what you mean. On a phone, pasting a url is the main way to tack.
-   **A tag can start with `http://`** (`sanitizeTag` only drops `#` and lowercases), but such text
    is taken as a url; type `#` first (`#https://…`) to search for that tag. A url without
    `http(s)://` (`example.com`) is searched as a tag: tack needs the scheme, which a pasted url
    has.
-   **Rejected:** a separate "+ Tack" button opening a panel (one more step on every tack, and a
    second field in a small header); a labelled Search | Tack toggle (still two modes to keep in
    mind, and a toggle to miss before pasting).

### Accounts and sign-in move to Better Auth, then Google sign-in is added (2026-12-13)

tack's hand-written auth (bcrypt passwords, a JWT in a cookie, login links) moves to
[Better Auth](https://better-auth.com), in steps: upgrade the MongoDB driver, switch to Better Auth
sessions with existing accounts and passwords kept, then add Google sign-in. With Google:

-   **The same email as an existing account** signs in to that account (Google has verified the
    email). **The first time, Google takes it over** (2026-12-21): signing up checks no email, so
    whoever made the account may not own its email. Its password goes, and every session, login link
    and API key ends; the account is then verified, and later Google sign-ins end nothing. An honest
    account that adds Google loses its password too, so it can't log in to the API with one: it
    makes an API key instead. Replaces the 2026-12-20 decision, which kept the password (the risk:
    someone who signed up with another person's email kept a password to the account that person's
    Google later opened). Rejected: asking for the password once before connecting Google (Better
    Auth's default is to refuse); turning off sign-up with a password (it doesn't fix accounts that
    exist, previews have no Google, and the tests sign up with passwords; for later, if spam
    sign-ups come).
-   **A new user** picks a username on a short page after Google, since usernames are in profile
    urls. Until then the account has a random one, and every page leads to that page.
-   **Passwords stay** on accounts without Google, and on those Google opened before 2026-12-21.
-   **Google works on prod and localhost only:** Google needs exact redirect urls, and preview urls
    change with every deploy.

Since the switch: sessions last 7 days unused and end on logout; emails are stored and matched in
lowercase (Better Auth looks them up that way, and existing accounts were moved over in lowercase);
the username rule is unchanged. Of Better Auth's own endpoints only sign-out and Google's callback
are served (2026-12-20): its sign-up skipped tack's username and password rules.

-   **Why:** Google sign-in needs OAuth done right (state, PKCE, verifying the id token), and the
    library also fixes three of the hardening items: sessions behind an HttpOnly cookie that expire
    and can be revoked, and rate limits on sign-in. A spike (below) showed it fits tack's data.
-   **Rejected:** adding Google to the hand-written auth (more security code of our own to get
    right); next-auth / Auth.js (its latest release is still v4; v5 has stayed in beta).
-   **Spike (2026-12-13, better-auth 1.7.30, local throwaway data):** an account stored as tack
    stores it today, moved over by copying its bcrypt hash into Better Auth's `account` collection,
    signed in by username and by email with its old password, and kept its `_id` (so tacks keep
    their `userId`). Sign-up with a username works and refuses a taken one; passwords stay bcrypt.
    The session cookie is `HttpOnly; SameSite=Lax`, lasts 7 days, and `revokeSessions` signs out
    everywhere. A one-time token works once; it can be set to last 10 minutes and be stored hashed,
    as login links are. Rate limits, stored in the database (Vercel is serverless), returned 429
    after the limit. The Google redirect carries state and PKCE.

### With a query, the tag sidebar counts only the tacks it finds (2026-12-12)

On a profile with a query, the tag sidebar lists the tags of the tacks the query finds, each with
how many of those tacks have it; tags no found tack has are hidden. Tags in the query stay listed
even when no found tack has them (a without tag always counts 0), still marked and struck through as
before, so a click can take them out. Without a query it counts all the profile's tacks, as before.
Clicking a tag works as before.

-   **Why:** the counts show what is left to narrow by, and which tags the results share.
-   **Rejected:** keeping every tag with 0 for those not found: with 800+ tags the found ones would
    be lost among them.

### Rename a tag on all your tacks; renaming to a tag you have merges them (2026-12-11)

On Explore, each of your tags has a pencil: give it a new name and every one of your tacks with it
changes. If the new name is a tag you already have, the button says "Merge into …" and the two
become one: a tack with both keeps it once, where it was. The new name follows the tag rules (one
word, `#` and case dropped). Only your own tacks change.

-   **Why:** the data review found 43 groups of near-duplicate tags (`microservice` /
    `microservices`, `gitflow` / `git-flow`). Merging them makes a plain search find everything,
    with no need for "or".
-   **Rejected:** a separate merge action (rename already does it, and the button says which one
    happens); suggesting duplicates automatically (later, once renaming is in use); an undo (the
    merge can't be split again, so the button names the tag it merges into).

### The search box joins tag pills with a clickable and/or (2026-12-10)

Searching needs no syntax. Each tag you add is a pill, joined to the one before by a small "and", so
a plain search works as it always has. Clicking an "and" makes it "or": the tags on both sides join
one box, meaning either of them. Clicking an "or" splits the box again. A pill's menu can exclude it
("not"). Suggestions (your own tags, with counts) can be added with and, or or not, and Enter takes
the tag you're typing towards (`arch` finds architecture). Under the field and on the results, the
search is said in words: "testing and (react or playwright), not later". The pills become the typed
query below (`testing (react | playwright) -later`), so urls and the server are unchanged, and
typing that syntax in the url still works.

-   **Why:** tack is for anyone who saves links, not for power users. "And" and "or" are words
    everyone reads the same way, and the box shows what goes together. Several either-boxes are
    possible: `(microservice | microservices) (testing | tests)` is a few clicks.
-   **Rejected:** three buckets (must have / any of / without), tried 2026-12-10: "any of" on one
    tag read as OR with the others (must have testing, any of tdd looked like "testing or tdd" but
    meant both). Also typed syntax as the main way in (fast only once you've learned it), and a
    free-form group builder (nested groups, drag and drop: heavy for a search box in the header).
-   **Not clickable:** nested queries, such as an "or" of two "and"s (`docs | (react later)`) or a
    "not" of a box. Typed in the url they still search, and the results show them as text with
    Clear.

### Search combines tags with symbols: space, `|`, `-`, parentheses (2026-12-09)

A search is a query over tags: whitespace (or `&`) means and, `|` means or, `-` before a tag or
group means not, and parentheses group. `(frontend | backend) testing -later` finds tacks tagged
testing, and frontend or backend, but not later. Not binds tighter than and, and and than or, so
`a | b c` is `a | (b c)`. A double-quoted term is a literal tag (`"a|b"`), for the rare tag that
contains an operator. A `-` inside a tag is part of it (`ci-cd`). A query never fails: an unclosed
parenthesis closes at the end and a stray operator is ignored.

-   **Why:** tags are only worth having if you can combine them. Space already meant and, so every
    existing url (`?query=a b`) keeps its meaning, and the symbols are quick to type.
-   **Rejected:** AND / OR / NOT words: slower to type, and a tag named `or` or `not` would be
    ambiguous.

### Log in on another device, by a link that works once (2026-12-09)

A signed-in user can make a login link (in settings; it was the phone icon in the header): a link
and its QR code that log another browser in as them. It works once and expires after 10 minutes;
only a hash of its code is stored. Opening the link only shows a "Log in as @username" button, and
the button uses it up: link previews in chat apps and mail scanners open urls too, and must not
spend the code.

-   **Why:** signing a phone in without typing a password; and local and preview access (`tack-open`
    logs in as demo through the public API and opens such a link) without any dev-only code in the
    app.
-   **Rejected:** a dev-only sign-in route (it shipped with the app, switched off by an env flag);
    emailed magic links (tack sends no email).

### Tacking a url you already have adds its tags, not a second tack (2026-12-08)

If you tack a url that's already one of your tacks (the same url, exactly), tack doesn't save it
again: it adds any new tags to the existing tack and says so ("Already saved: added x y"). Other
people's tacks of the same url don't count.

-   **Why:** the data review found 20 pages saved twice, usually with different tags. Merging keeps
    one tack per page with all its tags, and needs no extra step.
-   **Rejected:** asking first (a confirm step): one more click for the common case, and saying no
    would only make the duplicate this avoids. Existing duplicates aren't merged.

### Brand icon: an orange pin on a dark tile (2026-12-06)

tack's icon (browser tab, bookmarks, phone home screen) is a pushpin in the accent orange
(`#f97316`) on a dark zinc tile (`#18181b`), matching the header. Files: `public/favicon.svg` (the
source), `favicon.ico` (16/32/48 px, for old browsers) and `apple-touch-icon.png` (180 px, square:
iOS rounds the corners).

-   **Why:** "tack" is a pin; picked from four drafts as the one that reads best at 16 px and fits
    the dense look.

### Tags have no spaces (2026-12-06)

A tag is one word: lowercase, no spaces, hyphens for multi-word tags (`system-design`, `ci-cd`),
like Twitter hashtags or GitHub topics.

-   **Why:** a space ends a tag, which makes typing tags fast (space turns a word into a pill).
    Filters and urls stay simple (`?query=system-design devops` means both tags). It matches every
    existing tag.
-   **Rejected:** tags with spaces. Space could no longer commit a pill (only Enter or comma),
    adding a tack would need a structured API instead of `url #a #b`, the filter url would need a
    new separator, and existing hyphenated tags would need a decision or a migration.

### Tags are shown without `#` (2026-12-06)

Chips, pills and the tag sidebar show a tag as itself (`testing`, not `#testing`). Typing `#` is
still accepted and stripped, so `url #a #b` and old habits keep working. No stored tag has a `#`.

-   **Why:** the UI shows tags visually now, so the `#` is noise.

### Dense UI (2026-12-05)

The look is the "Dense" direction from the
[UI mockups](https://claude.ai/artifact/Fz8ewfEi2yL81muqPMKVM8): IBM Plex Sans and Mono, zinc with
an orange accent, a dark header, compact one-line tack rows with tag chips, tags in a sidebar with
counts, and day-first dates (`28 Nov 2026`).

-   **Why:** chosen over a calm list (A) and cards (B). With 700+ tacks and 800+ tags, finding links
    by tag matters most, and the dense rows and tag sidebar serve that.

### Your data is yours to take (2026-12-03)

From settings you can download all your tacks as one versioned JSON file and import it into any
account (until 2026-12-20 both were on your own profile). Import skips tacks you already have (same
url and time), so importing twice is safe. The file has no ids, so it moves between accounts and
databases.

-   **Why:** tack had no way to back up or move data; the first need after three years dormant was a
    safe copy.
