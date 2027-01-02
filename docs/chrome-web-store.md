# The Chrome extension in the Chrome Web Store

What the store's [dashboard](https://chrome.google.com/webstore/devconsole) is told about the
extension, so that an update says the same. The owner has the account and presses Submit. Change
this page with the extension: an answer that's no longer true can get it taken down.

## Store listing

| Field       | What                                                                 |
| ----------- | -------------------------------------------------------------------- |
| Name        | tagpin (from `manifest.json`)                                        |
| Short text  | The manifest's `description`, at most 132 characters                 |
| Category    | The dashboard's closest to tools or productivity                     |
| Language    | English                                                              |
| Homepage    | `https://tagpin.app`                                                 |
| Support     | `https://github.com/aljorhythm/tagpin/issues`                        |
| Icon        | `extension/icons/128.png`, already in the zip                        |
| Screenshots | 1280 x 800, one to five                                              |
| Small tile  | 440 x 280, optional: a listing without one is shown after the others |

The description:

```text
Save the page you're on to tagpin, with tags, and find it again.

Press the button, type a few tags, press Enter. The page is on your tagpin profile, under the tags you gave it.

- Tags work as they do on tagpin.app: a space makes one, Backspace takes one out.
- It uses your login on tagpin.app. If you aren't logged in, it offers to.
- It's free, and you need a tagpin account. You can make one with Google.

What it does with your data: when you press "Pin this page", the page's address and your tags are sent to tagpin.app and saved to your profile, which anyone can see. It doesn't read what's on the page, your other tabs or your history.
```

## Privacy

-   **Single purpose:** Saves the page you're on to your tagpin account, with the tags you type.
-   **Why `activeTab`:** To read the address and title of the tab you're on when you press the
    extension's button, so that it can show you the page and save it.
-   **Why access to `https://tagpin.app/*`:** To check whether you're logged in to tagpin, and to
    save the page to your account there. It asks for no other site.
-   **Remote code:** No. All its code is in the package.
-   **Data it collects:** Web history, as the address of a page you pin is one. Nothing else.
-   **Certifications:** it isn't sold, isn't used for anything but the single purpose, and isn't
    used for lending or credit. All true: see the [policy](https://tagpin.app/privacy).
-   **Privacy policy:** `https://tagpin.app/privacy`

## Test instructions

```text
Log in at https://tagpin.app/login with any Google account (this makes a free tagpin account, and asks for a username). Then open any web page, press the extension's button, type a tag and press Enter. "See your pins" shows the saved page.

tags-field.js is minified, not obfuscated. Its source is public: https://github.com/aljorhythm/tagpin/tree/main/extension
```

## Distribution

Public, free, all regions.

## A new version

1. Raise `version` in `extension/manifest.json`: the store refuses one it has already had.
2. Once that has merged, `tagpin-extension-zip` makes `dist/tagpin-extension.zip`.
3. In the dashboard: Package, Upload new package, then Submit for review.

A review takes a few days for most extensions, and up to a few weeks.
