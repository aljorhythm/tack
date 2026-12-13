import type { BrowserContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import sites from "../test-helpers/test-sites";
import { invalidUrl } from "../test-helpers/tacks";
import { faker } from "@faker-js/faker";
const site = sites[0];

test.describe("navbar", async () => {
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

    test("should show input when logged in", async () => {
        const page = await context.newPage();
        await page.goto("/");
        await expect(page.locator("nav .nav-input-box")).toBeVisible();
    });

    test("should go to profile page with added tack on add tack", async () => {
        const page = await context.newPage();
        await page.goto("/");

        const { url, title } = site;
        const inputString = `${url} #hello #there`;

        await page.locator("nav >> [placeholder='Tack a url https://...']").fill(inputString);
        await page.locator('nav >> button:text("add")').click();

        await page.waitForURL(`/profile/${username}`);

        await page.waitForSelector(`.tack:has-text("${url}")`);
        const tack = await page.locator(`.tack:has-text("${url}")`);
        await expect(tack).toBeVisible();

        const tagElements = await (await tack.locator(`.tag`)).elementHandles();
        await expect(tagElements.length).toBe(2);

        const titleElement = await tack.locator(`.title`);
        expect(await titleElement.textContent()).toBe(title);

        const createdAtElement = await tack.locator(`.created-at`);
        await expect((await createdAtElement.allInnerTexts())[0]).toMatch(
            /^[0-3]?[0-9] (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [0-9]{4}$/,
        );
    });

    test("tags typed after the url become pills and are saved with the tack", async () => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();
        await page.getByRole("textbox", { name: "Url to tack" }).click();
        await page.keyboard.type(`${url} #Pill-One pill-two # pill-two pill-three `, { delay: 30 });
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
        await page.locator('nav >> button:text("add")').click();

        await page.waitForURL(`/profile/${username}`);
        const tack = page.locator(`.tack:has-text("${url}")`);
        await expect(tack.locator(".tag")).toHaveText(["pill-one", "pill-two"]);
    });

    test("tacking a url you already have adds the new tags to it and says so", async () => {
        const page = await context.newPage();
        await page.goto("/");
        const url = invalidUrl();
        const urlInput = page.locator("nav >> [placeholder='Tack a url https://...']");
        const add = page.locator('nav >> button:text("add")');

        await urlInput.fill(`${url} #first`);
        await add.click();
        await page.waitForURL(`/profile/${username}`);
        await expect(page.locator(`.tack:has-text("${url}")`)).toHaveCount(1);

        await urlInput.fill(`${url} #first #second`);
        await add.click();
        await expect(page.getByRole("status")).toHaveText("Already saved: added second");
        // the toast stays clear of the url field, so you can type the next one
        const toastBox = await page.getByRole("status").boundingBox();
        const fieldBox = await page.locator("nav .nav-input-box").boundingBox();
        expect(toastBox!.y).toBeGreaterThan(fieldBox!.y + fieldBox!.height);
        const tack = page.locator(`.tack:has-text("${url}")`);
        await expect(tack).toHaveCount(1);
        await expect(tack.locator(".tag")).toHaveText(["first", "second"]);
    });

    test("should go to profile page with query on search", async () => {
        const page = await context.newPage();
        await page.goto("/");

        const inputString = `#hello #there`;

        await page.locator("nav >> .search-mode").click();
        await page.locator("nav >> [placeholder='Filter by tags']").fill(inputString);
        await page.locator('nav >> button:text("search")').click();

        await page.waitForURL(`/profile/${username}?query=hello+there`);
    });

    test("search terms become pills as you type, and Enter filters by all of them", async () => {
        const page = await context.newPage();
        await page.goto("/");
        await page.locator("nav >> .search-mode").click();
        await page.keyboard.type("Hello #there  ");
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello", "there"]);
        await expect(page.locator("nav").getByPlaceholder("Filter by tags")).toHaveValue("");
        // Backspace highlights the pill next to the cursor, a second one deletes it
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill[data-highlighted]")).toHaveText("there");
        await page.keyboard.press("Backspace");
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello"]);
        await page.keyboard.type("again");
        await page.keyboard.press("Enter");
        await page.waitForURL(`/profile/${username}?query=hello+again`);
        await expect(page.locator("nav .tag-pill")).toHaveText(["hello", "again"]);
    });

    test("should go to home when press on logo", async () => {
        const page = await context.newPage();
        await page.goto(`/${faker.word.sample()}`);
        await page.locator('nav >> :text("Tack")').click();
        await page.waitForURL(`/`);
    });
});

export {};
