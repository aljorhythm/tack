import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import sites from "../test-helpers/test-sites";
import { createTack, createTacks, invalidUrl } from "../test-helpers/tacks";
import retry from "async-retry";
import { faker } from "@faker-js/faker";
import log from "../log";
const site = sites[0];

test.describe("profile", async () => {
    let username: string;
    let context: BrowserContext;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
    });

    test("should show profile page elements from public view", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await expect(page.locator(`text=@${username}`)).toBeVisible();
    });

    test("should show profile page elements when logged in", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await expect(page.locator(`text=@${username}`)).toBeVisible();
    });

    test("only the owner gets the actions menu (edit, delete) on their tacks", async ({
        browser,
    }) => {
        await createTack(context.request, { inputString: `${invalidUrl()} #owner-only` });
        const rowMenus = (page: Page) =>
            page.locator(".tack").getByRole("button", { name: "More actions" });

        const owner = await context.newPage();
        await owner.goto(`/profile/${username}`);
        await expect(rowMenus(owner).first()).toBeVisible();

        const visitor = await (await browser.newContext()).newPage();
        await visitor.goto(`/profile/${username}`);
        await expect(visitor.locator(".tack").first()).toBeVisible();
        await expect(rowMenus(visitor)).toHaveCount(0);

        const other = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const otherPage = await other.context.newPage();
        await otherPage.goto(`/profile/${username}`);
        await expect(otherPage.locator(".tack").first()).toBeVisible();
        await expect(rowMenus(otherPage)).toHaveCount(0);
    });

    test("read text shows only to signed-in viewers (the text endpoint needs a login)", async ({
        browser,
    }) => {
        await createTack(context.request, { inputString: `${invalidUrl()} #read-text` });
        const readButtons = (page: Page) =>
            page.locator(".tack").getByRole("button", { name: "Read text" });

        const visitor = await (await browser.newContext()).newPage();
        await visitor.goto(`/profile/${username}`);
        await expect(visitor.locator(".tack").first()).toBeVisible();
        await expect(readButtons(visitor)).toHaveCount(0);

        const other = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const otherPage = await other.context.newPage();
        await otherPage.goto(`/profile/${username}`);
        await expect(readButtons(otherPage).first()).toBeVisible();
    });

    test("should be able to edit tack", async () => {
        const page = await context.newPage();
        await createTack(context.request, { inputString: `${site.url} #hello #there` });
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);

        let tagsContainer = await tack.locator(".tags");
        expect(await tagsContainer.count()).toBe(1);

        await tack.getByRole("button", { name: "More actions" }).click();
        let editButton = await tack.locator('button:text-is("edit tags")');
        await editButton.click();

        tagsContainer = await tack.locator(".tags");
        expect(await tagsContainer.count()).toBe(0);

        // the tags are pills: remove both, type new ones
        const editTags = tack.locator(".edit-tags");
        await expect(editTags.locator(".tag-pill")).toHaveText(["hello", "there"]);
        await editTags.getByRole("button", { name: "Remove tag hello" }).click();
        await editTags.getByRole("button", { name: "Remove tag there" }).click();
        await editTags.getByPlaceholder("tags").click();
        await page.keyboard.type("#another two ", { delay: 30 });
        await expect(editTags.locator(".tag-pill")).toHaveText(["another", "two"]);

        editButton = await tack.locator('button:text-is("edit tags")');
        expect(await editButton.count()).toBe(0);

        let saveButton = await tack.locator('button:text-is("save")');
        await saveButton.click();

        await tack.getByRole("button", { name: "More actions" }).click();
        editButton = await tack.locator('button:text-is("edit tags")');
        expect(await editButton.count()).toBe(1);
        saveButton = await tack.locator('button:text-is("save")');
        expect(await saveButton.count()).toBe(0);

        await retry(
            async () => {
                const tack = await page.locator(`.tack:has-text("${url}")`);
                const tagElements = await (await tack.locator(`.tag`)).elementHandles();
                const expectedTags = await Promise.all(
                    tagElements.map(async (e) => await e.textContent()),
                );
                expect(expectedTags).toStrictEqual(["another", "two"]);
            },
            {
                retries: 3,
            },
        );
    });

    test("should be able to see iframe of target website after clicking preview", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);

        let iframe = await tack.locator("iframe");
        expect(iframe).not.toBeVisible();

        // open
        await tack.getByRole("button", { name: "Preview site" }).click();
        iframe = await tack.locator("iframe");
        expect(iframe).toBeVisible();

        expect(await iframe.getAttribute("src")).toBe(url);

        // close
        await tack.getByRole("button", { name: "Preview site" }).click();
        iframe = await tack.locator("iframe");
        expect(iframe).not.toBeVisible();
    });

    test("should be able to see text of target website after clicking read text", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url, text } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);
        let urlToText;

        urlToText = await tack.locator(".url-to-text");
        expect(urlToText).not.toBeVisible();

        // open
        await tack.getByRole("button", { name: "Read text" }).click();

        await retry(
            async () => {
                let urlToText = await tack.locator(".url-to-text");
                expect(urlToText).toBeVisible();
                expect(await urlToText.textContent()).toStrictEqual(text);
            },
            {
                retries: 3,
            },
        );
    });

    test("should open website in new tab when url is clicked", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const newPageWait = page.context().waitForEvent("page", (p) => {
            return p.url() === url;
        });

        const tack = await page.locator(`.tack:has-text("${url}")`);
        await tack.locator(".url").click();

        const newPage = await newPageWait;
        expect(newPage.url()).toStrictEqual(url);
    });
});

test.describe("delete tack", () => {
    let username: string;
    let context: BrowserContext;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
        await createTacks(
            context.request,
            sites.map((site) => {
                return { inputString: site.url };
            }),
        );
    });

    test("should not show deleted tack", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);
        await tack.getByRole("button", { name: "More actions" }).click();
        let deleteButton = await tack.locator(":text-is('delete')");
        // the row hides straight away; wait for the server to delete it before reloading
        const deleted = page.waitForResponse(
            (response) => response.request().method() === "DELETE" && response.ok(),
        );
        await deleteButton.click();
        await expect(page.locator(`.tack:has-text("${url}")`)).not.toBeVisible();
        await deleted;
        await page.reload();
        await expect(page.locator(`.tack:has-text("${url}")`)).not.toBeVisible();
    });
});

test.describe("profile with query", () => {
    let username: string;
    let context: BrowserContext;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
        for (const tack of sites) {
            await createTack(context.request, {
                inputString: `${tack.url} ${tack.tags.join(" ")}`,
            });
        }
    });

    test("should show search query from url in search input", async () => {
        const page = await context.newPage();
        const randomString = faker.word.sample();
        await page.goto(`/profile/${username}?query=${randomString}`);
        await expect(page.locator(`nav .tag-pill`)).toHaveText([randomString.toLowerCase()]);
        await expect(page.locator("nav").getByPlaceholder("Filter by tags")).toHaveValue("");
    });

    test("copy to clipboard", async () => {
        if (context.browser.name !== "chromium") {
            log("skipping clipboard copy test on non-chromium");
            return;
        }
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);

        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await page.click(".copy-to-clipboard");
        const text = await page.evaluate(async () => await navigator.clipboard.readText());
        expect(text).toEqual(`${sites[1].title}
${sites[1].url}

${sites[0].title}
${sites[0].url}`);
    });

    test("clicking on tag in tack item should redirect to profile page with query", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);
        const tag = await tack.locator(`.tag`).nth(0);
        const tagValue = await tag.innerText();
        await tag.click();
        await page.waitForURL(`/profile/${username}?query=${tagValue}`);
    });
});
