import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import sites from "../test-helpers/test-sites";
import { createTack, createTacks, importTackFrom, invalidUrl } from "../test-helpers/tacks";
import { faker } from "@faker-js/faker";
import log from "../log";
import { screenshot } from "../test-helpers/screenshot";
import { present } from "../test-helpers/present";
const site = sites[0];

test.describe("profile", () => {
    let username: string;
    let context: BrowserContext;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
        // the tack the edit, preview, read text and open tests use
        await createTack(context.request, { inputString: `${site.url} #hello #there` });
    });

    test("should show profile page elements from public view", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await expect(page.locator(`text=@${username}`)).toBeVisible();
    });

    test("should show profile page elements when logged in", async ({}, testInfo) => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await expect(page.locator(`text=@${username}`)).toBeVisible();
        await expect(page.locator(".tack").first()).toBeVisible();
        await screenshot(page, testInfo, "profile");
    });

    test("a search that finds nothing says so, and one click shows every tack again", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=nothing-has-this-tag`);
        await expect(page.getByText("No tacks match this search.")).toBeVisible();
        await page.getByRole("link", { name: /^Show (all|the) \d+ tacks?$/ }).click();
        await page.waitForURL(`/profile/${username}`);
        await expect(page.locator(".tack").first()).toBeVisible();
    });

    test("a new account's profile says how to save a first link", async ({ browser }) => {
        const newcomer = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await newcomer.context.newPage();
        await page.goto(`/profile/${newcomer.username}`);
        await expect(page.getByText("No tacks yet")).toBeVisible();

        const visitor = await (await browser.newContext()).newPage();
        await visitor.goto(`/profile/${newcomer.username}`);
        await expect(
            visitor.getByText(`@${newcomer.username} hasn't tacked a link yet.`),
        ).toBeVisible();
    });

    test("only the owner gets edit and delete on their tacks", async ({ browser }) => {
        await createTack(context.request, { inputString: `${invalidUrl()} #owner-only` });
        const rowMenus = (page: Page) =>
            page.locator(".tack").getByRole("button", { name: /^(Edit tags|Delete)$/ });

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

    test("a deleted tack can be put back with its tags and date, and the count follows", async ({
        browser,
    }) => {
        const own = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const savedAt = new Date("2026-03-04T12:00:00.000Z");
        const url = invalidUrl();
        await importTackFrom(own.context.request, { url, tags: ["kept-tag"], savedAt });
        await createTack(own.context.request, { inputString: `${invalidUrl()} #other` });
        const page = await own.context.newPage();
        await page.goto(`/profile/${own.username}`);
        const summary = page.locator(".profile-summary");
        await expect(summary).toHaveText("2 tacks");

        const tack = page.locator(".tack").filter({ hasText: url });
        await tack.getByRole("button", { name: "Delete" }).click();
        await expect(summary).toHaveText("1 tack");
        await page.getByRole("button", { name: /^Undo deleting/ }).click();
        await expect(summary).toHaveText("2 tacks");
        await expect(tack.locator(".tag")).toHaveText(["kept-tag"]);
        await expect(tack.locator(".created-at")).toHaveText("4 Mar 2026");

        // undoing one leaves the other's undo, though the list was fetched again
        const other = page.locator(".tack").filter({ hasText: "other" });
        await other.getByRole("button", { name: "Delete" }).click();
        await expect(summary).toHaveText("1 tack");
        await tack.getByRole("button", { name: "Delete" }).click();
        await expect(summary).toHaveText("0 tacks");
        const undos = page.getByRole("button", { name: /^Undo deleting/ });
        await expect(undos).toHaveCount(2);
        await undos.first().click();
        await expect(summary).toHaveText("1 tack");
        await expect(undos).toHaveCount(1);
        await undos.click();
        await expect(summary).toHaveText("2 tacks");

        // without the undo it's gone for good
        await tack.getByRole("button", { name: "Delete" }).click();
        await expect(page.getByRole("button", { name: /^Undo deleting/ })).toBeVisible();
        await page.reload();
        await expect(summary).toHaveText("1 tack");
        await expect(tack).toHaveCount(0);
    });

    test("a long tag stays inside its box on a narrow phone", async () => {
        const long = "continuous-delivery-and-integration";
        await createTack(context.request, { inputString: `${invalidUrl()} ${long} devops` });
        const page = await context.newPage();
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto(`/profile/${username}?query=${long}`);
        const tag = page.locator(".tack .tag").filter({ hasText: long });
        await expect(tag).toBeVisible();
        const spill = await tag.evaluate((box) => {
            const text = document.createRange();
            text.selectNodeContents(box);
            const [inside, around] = [text.getBoundingClientRect(), box.getBoundingClientRect()];
            return Math.max(inside.bottom - around.bottom, inside.right - around.right);
        });
        expect(spill).toBeLessThanOrEqual(0);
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
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);

        const tagsContainer = tack.locator(".tags");
        await expect(tagsContainer).toHaveCount(1);

        const editButton = tack.getByRole("button", { name: "Edit tags" });
        await editButton.click();

        await expect(tagsContainer).toHaveCount(0);

        // the tags are pills: remove both, type new ones
        const editTags = tack.locator(".edit-tags");
        await expect(editTags.locator(".tag-pill")).toHaveText(["hello", "there"]);
        await editTags.getByRole("button", { name: "Remove tag hello" }).click();
        await editTags.getByRole("button", { name: "Remove tag there" }).click();
        await editTags.getByPlaceholder("tags").click();
        await page.keyboard.type("#another two ", { delay: 30 });
        await expect(editTags.locator(".tag-pill")).toHaveText(["another", "two"]);

        await expect(editButton).toHaveCount(0);

        const saveButton = tack.locator('button:text-is("save")');
        await saveButton.click();

        await expect(editButton).toHaveCount(1);
        await expect(saveButton).toHaveCount(0);

        await expect(page.locator(`.tack:has-text("${url}") .tag`)).toHaveText(["another", "two"]);
    });

    test("a tack that isn't deleted comes back and says why, and so do tags that aren't saved", async ({}, testInfo) => {
        const url = invalidUrl();
        await createTack(context.request, { inputString: `${url} #kept` });
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const tack = page.locator(".tack").filter({ has: page.locator(`[href="${url}" i]`) });
        await page.route("**/api/user/tack/*", (route) =>
            route.fulfill({ status: 401, json: { error: "not logged in" } }),
        );

        await tack.getByRole("button", { name: "Delete" }).click();
        await expect(page.getByRole("status")).toHaveText("Couldn't delete it: not logged in");
        await expect(tack).toHaveCount(1);

        await tack.getByRole("button", { name: "Edit tags" }).click();
        await tack.getByPlaceholder("tags").fill("half");
        await tack.locator('button:text-is("save")').click();
        await expect(page.getByRole("status")).toHaveText("Couldn't save the tags: not logged in");
        await expect(tack.locator(".edit-tags .tag-pill")).toHaveText(["kept", "half"]);
        await screenshot(page, testInfo, "tags-not-saved");
    });

    test("tags removed faster than the page redraws all stay removed", async () => {
        const url = invalidUrl();
        await createTack(context.request, { inputString: `${url} #first #second #third` });
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const tack = page.locator(".tack").filter({ has: page.locator(`[href="${url}" i]`) });
        await tack.getByRole("button", { name: "Edit tags" }).click();
        const editTags = tack.locator(".edit-tags");
        await expect(editTags.locator(".tag-pill")).toHaveText(["first", "second", "third"]);

        // in the page: Playwright's own clicks wait for it to settle in between
        await editTags.evaluate(async (field) => {
            for (const tag of ["first", "second"]) {
                const remove = field.querySelector<HTMLElement>(`[aria-label="Remove tag ${tag}"]`);
                if (!remove) {
                    throw new Error(`nothing removes ${tag}`);
                }
                remove.click();
                await new Promise((resolve) => setTimeout(resolve));
            }
        });
        await expect(editTags.locator(".tag-pill")).toHaveText(["third"]);
    });

    test("should be able to see iframe of target website after clicking preview", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);

        const iframe = tack.locator("iframe");
        await expect(iframe).toBeHidden();

        // open
        await tack.getByRole("button", { name: "Preview site" }).click();
        await expect(iframe).toBeVisible();
        await expect(iframe).toHaveAttribute("src", url);

        // close
        await tack.getByRole("button", { name: "Preview site" }).click();
        await expect(iframe).toBeHidden();
    });

    test("should be able to see text of target website after clicking read text", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const { url, text } = site;
        const tack = await page.locator(`.tack:has-text("${url}")`);
        await expect(tack.locator(".url-to-text")).toBeHidden();

        // open
        await tack.getByRole("button", { name: "Read text" }).click();

        await expect(tack.locator(".url-to-text")).toBeVisible();
        await expect.poll(() => tack.locator(".url-to-text").textContent()).toBe(text);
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
        const deleteButton = tack.getByRole("button", { name: "Delete" });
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
        await expect(
            page.locator("nav").getByPlaceholder("Search tags or paste a url"),
        ).toHaveValue("");
    });

    test("copy to clipboard", async () => {
        if (context.browser.name !== "chromium") {
            log("skipping clipboard copy test on non-chromium");
            return;
        }
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);

        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await page.getByRole("button", { name: "Copy list of titles and urls" }).click();
        await expect(page.getByRole("status")).toHaveText("Copied");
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
