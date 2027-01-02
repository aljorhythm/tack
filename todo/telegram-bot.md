---
status: now # now | next | later
owner: Connect Telegram in settings on tagpin.app, and share a page to the bot from an iPhone
---

# A Telegram bot: send it a link, and it's pinned

On an iPhone, saving a link means copying it into the site. Chrome there has no extensions, and
Safari's come inside an App Store app, which the owner doesn't want people to have to install
(2027-01-02). Many people already have Telegram, and it's in the phone's share sheet.

**What it's like:** Share → Telegram → tagpin → type tags if you want → Send. The bot answers
"Pinned". The same works on Android and a computer, and for a message with a link that you forward.

**Linking, once:** "Connect Telegram" in settings opens `https://t.me/<bot>?start=<code>`, and you
press Start. Nothing to paste. The code works once and for a few minutes, like "Log in on another
device" ([login-link.ts](../lib/identity/login-link.ts)): its 43 base64url characters fit Telegram's
limit of 64 ([deep links](https://core.telegram.org/bots/features#deep-linking)).

**Built** (2027-01-02): connecting in settings
([#345](https://github.com/aljorhythm/tagpin/pull/345)), pinning
([#348](https://github.com/aljorhythm/tagpin/pull/348)), the privacy page
([#350](https://github.com/aljorhythm/tagpin/pull/350)), and switching it on
([#351](https://github.com/aljorhythm/tagpin/pull/351)). **Left:** trying it with the real bot.

**Later, if it's used:** your popular tags as buttons under "Pinned"; send a tag to find your pins.

**How it's built:** Telegram posts each message to a route of ours (a webhook), so there's no
process to run. It sends a secret we choose in the `X-Telegram-Bot-Api-Secret-Token` header
([setWebhook](https://core.telegram.org/bots/api#setwebhook)): refuse anything without it. Tests
never call Telegram: they post what it would send, and read the answer.

**What an iPhone sends** when a page is shared with a comment: two messages in the same second, the
page and then the comment (seen with the preview bot, 2027-01-02). So words by themselves are tags
for the link just before them.

**Not chosen:** an iOS Shortcut is fewer taps and needs no Telegram, but setting it up means pasting
an API key. An app of our own: closed PR #4.

**Done when** a person connects Telegram from settings, and shares a page to it from an iPhone with
tags, and the pin is in their list.
