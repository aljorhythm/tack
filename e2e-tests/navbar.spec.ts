import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import sites from "../test-helpers/test-sites";
import { invalidUrl } from "../test-helpers/tacks";
import { faker } from "@faker-js/faker";
import { screenshot } from "../test-helpers/screenshot";
import { present } from "../test-helpers/present";
const site = sites[0];

// One field: it searches by tags until it gets a url, which it tacks.
const FIELD = "Search tags or paste a url";
const field = (page: Page) => page.locator("nav").getByPlaceholder(FIELD);
const urlField = (page: Page) => page.locator("nav").getByRole("textbox", { name: "Url to tack" });
const tagsField = (page: Page) => page.locator("nav").getByPlaceholder("tags");
const button = (page: Page, name: "search" | "tack") =>
    page.locator("nav").getByRole("button", { name, exact: true });

// a paste, as the browser sends it (reading the real clipboard needs permissions not every browser
// here grants)
async function paste(page: Page, text: string) {
    await field(page).evaluate((input, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", text);
        input.dispatchEvent(
            new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
        );
    }, text);
}

test.describe("navbar", () => {
    let context: BrowserContext;
    let username: string;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        context = details.context;
        username = details.username;
    });

    test("should not show input in navbar when not logged in", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto("/");
        await expect(page.locator("nav .nav-input-box")).not.toBeVisible();
    });

    test("logged out, the header links to the docs", async ({ browser }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/");
        await page.locator("nav").getByRole("link", { name: "Docs" }).click();
        await page.waitForURL("/docs");
    });

    test("should show input when logged in", async () => {
        const page = await context.newPage();
        await page.goto("/");
        await expect(page.locator("nav .nav-input-box")).toBeVisible();
    });

    test(
        "a url filled in with tags is tacked, with its title, and you go to your profile",
        { tag: "@deployed" },
        async () => {
            const page = await context.newPage();
            await page.goto("/");

            const { url, title } = site;
            await field(page).fill(`${url} #hello #there`);
            await button(page, "tack").click();

            await page.waitForURL(`/profile/${username}`);

            const tack = page.locator(`.tack:has-text("${url}")`);
            await expect(tack).toBeVisible();
            await expect(tack.locator(".tag")).toHaveCount(2);
            await expect(tack.locator(".title")).toHaveText(title);
            await expect(tack.locator(".created-at")).toHaveText(
                /^[0-3]?[0-9] (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [0-9]{4}$/,
            );
        },
    );

    test("typing a url turns the field into a tack; tags typed after it become pills", async () => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();
        await field(page).click();
        await page.keyboard.type(`${url} #Pill-One pill-two # pill-two pill-three `, { delay: 30 });
        await expect(urlField(page)).toHaveValue(url);
        await expect(button(page, "tack")).toBeVisible();
        await expect(page.locator("nav .tack-hint")).toBeVisible();
        await expect(page.locator("nav .tag-pill")).toHaveText([
            "pill-one",
            "pill-two",
            "pill-three",
        ]);
        // Backspace highlights the pill next to the cursor, a second one deletes it
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill[data-highlighted]")).toHaveText("pill-three");
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill")).toHaveText(["pill-one", "pill-two"]);
        // ← moves between pills
        await page.keyboard.press("ArrowLeft");
        await expect(page.locator("nav .tag-pill[data-highlighted]")).toHaveText("pill-one");
        await button(page, "tack").click();

        await page.waitForURL(`/profile/${username}`);
        const tack = page.locator(`.tack:has-text("${url}")`);
        await expect(tack.locator(".tag")).toHaveText(["pill-one", "pill-two"]);
    });

    test("pasting a url puts you in its tags; Enter tacks it", async () => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();
        await field(page).click();
        await paste(page, `${url} pasted`);
        await expect(urlField(page)).toHaveValue(url);
        await expect(tagsField(page)).toBeFocused();
        await page.keyboard.type("typed", { delay: 30 });
        await page.keyboard.press("Enter");

        await page.waitForURL(`/profile/${username}`);
        const tack = page.locator(`.tack:has-text("${url}")`);
        await expect(tack.locator(".tag")).toHaveText(["pasted", "typed"]);
        // and the field searches again
        await expect(field(page)).toBeVisible();
    });

    test("Escape, or ×, goes back to the search you had", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=hello`);
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello"]);

        await field(page).click();
        await paste(page, invalidUrl());
        await expect(button(page, "tack")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(field(page)).toBeFocused();
        await expect(urlField(page)).toHaveCount(0);
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello"]);
        await expect(button(page, "search")).toBeVisible();

        // a whole url at once, as a phone keyboard's clipboard chip types it; then × (no Escape
        // key on a phone)
        await page.keyboard.insertText(invalidUrl());
        await expect(tagsField(page)).toBeFocused();
        await page.locator("nav").getByRole("button", { name: "Search instead" }).click();
        await expect(field(page)).toBeFocused();
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello"]);
    });

    test("tacking a url you already have adds the new tags to it and says so", async () => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();

        await field(page).fill(`${url} #first`);
        await button(page, "tack").click();
        await page.waitForURL(`/profile/${username}`);
        await expect(page.locator(`.tack:has-text("${url}")`)).toHaveCount(1);

        await field(page).fill(`${url} #first #second`);
        await button(page, "tack").click();
        await expect(page.getByRole("status")).toHaveText("Already saved: added second");
        // the toast stays clear of the field, so you can type the next one
        const toastBox = await page.getByRole("status").boundingBox();
        const fieldBox = await page.locator("nav .nav-input-box").boundingBox();
        expect(present(toastBox).y).toBeGreaterThan(present(fieldBox).y + present(fieldBox).height);
        const tack = page.locator(`.tack:has-text("${url}")`);
        await expect(tack).toHaveCount(1);
        await expect(tack.locator(".tag")).toHaveText(["first", "second"]);
    });

    test("a tack that fails says so and keeps what was typed, to try again", async ({}, testInfo) => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();
        await page.route("**/api/tack", (route) => route.fulfill({ status: 500, body: "no" }));

        await field(page).fill(`${url} #first`);
        await button(page, "tack").click();
        await expect(page.getByRole("status")).toHaveText(
            "Couldn't tack it: the server had a problem",
        );
        await expect(urlField(page)).toHaveValue(url);
        await expect(page.locator("nav .tag-pill")).toHaveText(["first"]);
        await screenshot(page, testInfo, "tack-failed");

        await page.unroute("**/api/tack");
        await button(page, "tack").click();
        await page.waitForURL(`/profile/${username}`);
        await expect(page.locator(`.tack:has-text("${url}")`)).toHaveCount(1);
    });

    test("should go to profile page with query on search", async () => {
        const page = await context.newPage();
        await page.goto("/");
        await field(page).fill(`#hello #there`);
        await button(page, "search").click();
        await page.waitForURL(`/profile/${username}?query=hello+there`);
    });

    test("search terms become pills as you type, and Enter filters by all of them", async () => {
        const page = await context.newPage();
        await page.goto("/");
        await field(page).click();
        await page.keyboard.type("#Hello #there  ");
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello", "there"]);
        await expect(field(page)).toHaveValue("");
        // Backspace highlights the pill next to the cursor, a second one deletes it
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill[data-highlighted]")).toHaveText("there");
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello"]);
        await page.keyboard.type("#again");
        await page.keyboard.press("Enter");
        await page.waitForURL(`/profile/${username}?query=hello+again`);
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello", "again"]);
    });

    // the test user's long username (up to 16rem) checks the account links don't push it either
    test("the field sits in the middle of the page; tacking, nothing scrolls sideways", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const bar = page.locator("nav .navbar-field");
        await expect(field(page)).toBeVisible();
        const viewport = present(page.viewportSize());
        // the page's width, without any scrollbar
        const pageWidth = await page.evaluate(() => document.documentElement.clientWidth);
        const offCentre = async () => {
            const box = present(await bar.boundingBox());
            return Math.abs(box.x + box.width / 2 - pageWidth / 2);
        };
        expect(await offCentre()).toBeLessThanOrEqual(3);

        // a long url and tags, with the hint
        await field(page).click();
        await paste(page, `${invalidUrl()}${"a-long-path/".repeat(8)} one two three four`);
        const hint = page.locator("nav .tack-hint");
        await expect(hint).toBeVisible();
        expect(await offCentre()).toBeLessThanOrEqual(3);
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
        const hintBox = present(await hint.boundingBox());
        expect(hintBox.x).toBeGreaterThanOrEqual(0);
        expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(viewport.width);
        // big enough to tap
        for (const target of [
            page.locator("nav .nav-input-box"),
            button(page, "tack"),
            page.locator("nav").getByRole("button", { name: "Search instead" }),
        ]) {
            const box = present(await target.boundingBox());
            expect(box.height).toBeGreaterThanOrEqual(40);
            expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        }
    });

    test("the logo goes home, which is your tacks", async () => {
        const page = await context.newPage();
        await page.goto(`/${faker.word.sample()}`);
        await page.locator('nav >> :text("Tack")').click();
        await page.waitForURL(`/profile/${username}`);
    });
});

export {};
