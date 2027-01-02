---
status: now # now | next | later
owner: Create the Telegram bot with BotFather, and put its token in Doppler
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

**Slices, a PR each:**

1.  **Connect and disconnect,** in settings. The bot answers Start with who you're connected as, and
    anyone not connected with how to.
2.  **Send a link, with tags after it: it's pinned.** The same rules as the site's box
    (`user.addTack`). The bot says what it pinned, or why it couldn't.
3.  **The privacy page says so,** before anyone else is told about the bot: Telegram can read what
    you send a bot (its chats aren't end-to-end encrypted), and what tagpin keeps (the Telegram
    account's id).

**Later, if it's used:** your popular tags as buttons under "Pinned"; send a tag to find your pins.

**How it's built:** Telegram posts each message to a route of ours (a webhook), so there's no
process to run. It sends a secret we choose in the `X-Telegram-Bot-Api-Secret-Token` header
([setWebhook](https://core.telegram.org/bots/api#setwebhook)): refuse anything without it. Tests
never call Telegram: they post what it would send, and read the answer.

**Check first:** on an iPhone, what arrives when a link is shared with a comment typed in the share
sheet: one message or two, and in which order. Slice 2 depends on it.

**The owner's:** create the bot with [BotFather](https://t.me/BotFather) (a name and a username
ending in `bot`), and put its token in Doppler. An agent gives the command and never sees the value.

**Not chosen:** an iOS Shortcut is fewer taps and needs no Telegram, but setting it up means pasting
an API key. An app of our own: closed PR #4.

**Done when** a person connects Telegram from settings, and shares a page to it from an iPhone with
tags, and the pin is in their list.
