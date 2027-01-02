import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { chromium, expect, test } from "@playwright/test";
import { z } from "zod";
import { SERVER } from "../extension/pin";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { present } from "../test-helpers/present";
import sites from "../test-helpers/test-sites";

const site = sites[0];

// Chrome with the extension as it's shipped, but for the address: this app's instead of tagpin.app
async function chromeWithExtension(host: string): Promise<{
    context: BrowserContext;
    extension: string;
    pressButton: (page: Page) => Promise<Page>;
    close: () => Promise<void>;
}> {
    const folder = mkdtempSync(path.join(tmpdir(), "tagpin-extension-"));
    execFileSync("node", ["scripts/build-extension.mts", folder]);
    for (const file of ["manifest.json", "pin.js"]) {
        const copy = path.join(folder, file);
        writeFileSync(copy, readFileSync(copy, "utf8").replaceAll(SERVER, host));
    }
    const profile = mkdtempSync(path.join(tmpdir(), "tagpin-chrome-"));
    const context = await chromium.launchPersistentContext(profile, {
        // the headless shell has no extensions
        channel: "chromium",
        baseURL: host,
        args: [
            `--disable-extensions-except=${folder}`,
            `--load-extension=${folder}`,
            // to press the toolbar's button, and reach the popup it opens
            "--enable-unsafe-extension-debugging",
            "--remote-debugging-port=0",
        ],
    });
    const page = await context.newPage();
    await page.goto("chrome://extensions");
    const id = await page.locator("extensions-item").getAttribute("id");
    await page.close();
    const extension = `chrome-extension://${present(id)}`;
    let second: Browser | undefined;
    return {
        context,
        extension,
        // presses the extension's button in the toolbar, over this page, and gives its popup
        pressButton: async (over) => {
            await over.bringToFront();
            const cdp = await present(context.browser()).newBrowserCDPSession();
            const targets = async () =>
                (await cdp.send("Target.getTargets", { filter: [{}] })).targetInfos;
            const tab = (await targets()).find((t) => t.type === "tab" && t.url === over.url());
            await cdp.send("Extensions.triggerAction", {
                id: present(id),
                targetId: present(tab).targetId,
            });
            const url = `${extension}/popup.html`;
            await expect.poll(async () => (await targets()).map((t) => t.url)).toContain(url);
            // this connection doesn't list the popup; one made once it's open does
            const [port] = readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split(
                "\n",
            );
            second = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
            const pages = second.contexts().flatMap((each) => each.pages());
            return present(pages.find((page) => page.url() === url));
        },
        close: async () => {
            await second?.close(); // only the connection
            await context.close();
            for (const made of [folder, profile]) {
                rmSync(made, { recursive: true, force: true });
            }
        },
    };
}

// The popup, opened as a page and told which tab is on: quicker, for what isn't about the button.
async function openPopup(context: BrowserContext, extension: string, tab: object): Promise<Page> {
    const popup = await context.newPage();
    await popup.addInitScript(`chrome.tabs.query = async () => [${JSON.stringify(tab)}]`);
    await popup.goto(`${extension}/popup.html`);
    return popup;
}

test("install it, log in to tagpin, press its button on a page: the page is pinned with its tags", async ({
    baseURL,
}) => {
    const { context, pressButton, close } = await chromeWithExtension(present(baseURL));
    try {
        const { username } = await signUp(context.request);
        const page = await context.newPage();
        // at another address than the app's: the extension may read it only because you pressed
        await page.goto(site.url.replace("localhost", "127.0.0.1"));
        const popup = await pressButton(page);
        await expect(popup.getByText(site.title, { exact: true })).toBeVisible();
        await popup.getByRole("textbox", { name: "Tags" }).fill("from-chrome later");
        await popup.getByRole("textbox", { name: "Tags" }).press("Enter");
        await expect(popup.getByRole("status")).toHaveText("Pinned");

        const profile = await context.newPage();
        await profile.goto(`/profile/${username}`);
        await expect(profile.locator(".tack .tag")).toHaveText(["from-chrome", "later"]);
    } finally {
        await close();
    }
});

test("not logged in: it offers to log in, also when the login ends while it's open", async ({
    baseURL,
}) => {
    const { context, extension, close } = await chromeWithExtension(present(baseURL));
    try {
        const tab = { url: site.url, title: site.title };
        const before = await openPopup(context, extension, tab);
        const [login] = await Promise.all([
            context.waitForEvent("page"),
            before.getByRole("link", { name: "Log in" }).click(),
        ]);
        await expect(login).toHaveURL("/login");

        await signUp(context.request);
        const popup = await openPopup(context, extension, tab);
        await popup.getByRole("textbox", { name: "Tags" }).fill("later");
        await context.clearCookies();
        await popup.getByRole("button", { name: "Pin this page" }).click();
        await expect(popup.getByRole("link", { name: "Log in" })).toBeVisible();
    } finally {
        await close();
    }
});

test("tags are typed as on tagpin: pills, tidied, and taken out again", async ({ baseURL }) => {
    const { context, extension, close } = await chromeWithExtension(present(baseURL));
    try {
        const { username } = await signUp(context.request);
        const tab = { url: site.url, title: site.title };
        const popup = await openPopup(context, extension, tab);
        const pills = popup.locator(".tag-pill");
        const field = popup.getByRole("textbox", { name: "Tags" });
        await field.pressSequentially("#Reading later,wrong oops ");
        await expect(pills).toHaveText(["reading", "later", "wrong", "oops"], { timeout: 5000 });
        await popup.getByRole("button", { name: "Remove tag wrong" }).click();
        await expect(pills).toHaveText(["reading", "later", "oops"]);
        await field.focus();
        // the first picks the last pill, the second takes it out
        await field.press("Backspace");
        await field.press("Backspace");
        await expect(pills).toHaveText(["reading", "later"]);
        // one still being typed counts too
        await field.pressSequentially("last");
        await field.press("Enter");
        await expect(popup.getByRole("status")).toHaveText("Pinned");

        const profile = await context.newPage();
        await profile.goto(`/profile/${username}`);
        await expect(profile.locator(".tack .tag")).toHaveText(["last", "later", "reading"]);
    } finally {
        await close();
    }
});

test("it says what it saves, and who can see that, before you pin", async ({ baseURL }) => {
    const { context, extension, close } = await chromeWithExtension(present(baseURL));
    try {
        await signUp(context.request);
        const tab = { url: site.url, title: site.title };
        const popup = await openPopup(context, extension, tab);
        await expect(
            popup.getByText("Saves the address and tags to your profile, which anyone can see."),
        ).toBeVisible();
    } finally {
        await close();
    }
});

test("your pins are one press away before you pin anything", async ({ baseURL }) => {
    const { context, extension, close } = await chromeWithExtension(present(baseURL));
    try {
        const { username } = await signUp(context.request);
        const tab = { url: site.url, title: site.title };
        const popup = await openPopup(context, extension, tab);
        await expect(popup.getByRole("button", { name: "Pin this page" })).toBeVisible();
        const [pins] = await Promise.all([
            context.waitForEvent("page"),
            popup.getByRole("link", { name: "See your pins" }).click({ timeout: 5000 }),
        ]);
        await expect(pins).toHaveURL(`/profile/${username}`);
    } finally {
        await close();
    }
});

test("the browser's own pages can't be pinned", async ({ baseURL }) => {
    const { context, extension, close } = await chromeWithExtension(present(baseURL));
    try {
        await signUp(context.request);
        const own = await openPopup(context, extension, { url: "chrome://settings", title: "" });
        await expect(own.getByText("This page can't be pinned")).toBeVisible();
    } finally {
        await close();
    }
});
