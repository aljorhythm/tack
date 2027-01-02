import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import { createTack, importTackFrom, invalidUrl } from "../test-helpers/tacks";
import { testSites } from "../test-helpers/test-sites";

// Search without syntax: tags are pills joined by "and"; clicking an "and" makes it "or" (a box:
// either of these); a pill can be excluded. That makes the same query a typed search would.
test.describe("search with and/or pills", () => {
    let username: string;
    let context: BrowserContext;
    const urls = {
        reactTesting: invalidUrl(),
        playwrightTesting: invalidUrl(),
        reactLater: invalidUrl(),
        vueTesting: invalidUrl(),
        docs: invalidUrl(),
    };

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
        const tags = [
            [urls.reactTesting, "#testing #react"],
            [urls.playwrightTesting, "#testing #playwright"],
            [urls.reactLater, "#testing #react #later"],
            [urls.vueTesting, "#testing #vue"],
            [urls.docs, "#docs"],
        ];
        for (const [url, tagString] of tags) {
            await createTack(context.request, { inputString: `${url} ${tagString}` });
        }
    });

    const pills = (page: Page) => page.locator("nav .tag-pill");
    const shownUrls = (page: Page) => page.locator(".tack .url");
    // the browser lowercases a link's host
    const shownHrefs = async (page: Page) =>
        (
            await shownUrls(page).evaluateAll((links: HTMLAnchorElement[]) =>
                links.map((a) => a.href),
            )
        ).sort();
    const lower = (...list: string[]) => list.map((url) => url.toLowerCase()).sort();

    async function pick(page: Page, typed: string, button: RegExp | string) {
        await page.locator("nav").getByPlaceholder("Search tags or paste a url").fill(typed);
        if (typeof button === "string") {
            await page.locator("nav").getByRole("button", { name: button }).click();
        } else {
            await page.locator("nav .suggestion-tag", { hasText: button }).click();
        }
    }

    const shownPills = (page: Page) =>
        page
            .locator("nav .tag-search .nav-input-box > *, nav .either-box > *")
            .evaluateAll((els) =>
                els
                    .map((el) =>
                        el.classList.contains("either-box")
                            ? "["
                            : el.classList.contains("tag-pill")
                            ? `${el.hasAttribute("data-excluded") ? "-" : ""}${
                                  el.querySelector(".tag-pill-name")?.textContent
                              }`
                            : el.classList.contains("connector")
                            ? el.textContent
                            : null,
                    )
                    .filter((text) => text !== null),
            );

    test("build testing and (react or playwright), not later, by clicking; reload keeps it", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        await pick(page, "tes", /^testing$/);
        await pick(page, "rea", "Add react with and");
        await pick(page, "pla", "Add playwright with and");
        // react and playwright: either one
        await page
            .locator("nav")
            .getByRole("button", { name: "Change and to or between react and playwright" })
            .click();
        await pick(page, "lat", "Add later with not");

        // the summary under the field says it in words
        await expect(page.locator("nav .search-panel .search-summary")).toHaveText(
            "testing and (react or playwright), not later",
        );
        await page.locator("nav").getByRole("button", { name: "search", exact: true }).click();

        await page.waitForURL(
            (url) => url.searchParams.get("query") === "testing (react | playwright) -later",
        );
        await expect(shownUrls(page)).toHaveCount(2);
        expect(await shownHrefs(page)).toEqual(lower(urls.reactTesting, urls.playwrightTesting));

        // the profile header says the search in words too, and × takes a tag out
        const summary = page.locator(".profile-summary .search-summary");
        await expect(summary).toContainText("not");

        await page.reload();
        await expect
            .poll(() => shownPills(page))
            .toEqual(["testing", "and", "[", "react", "or", "playwright", "-later"]);

        await summary.getByRole("button", { name: "Remove later from the search" }).click();
        await page.waitForURL(
            (url) => url.searchParams.get("query") === "testing (react | playwright)",
        );
        await expect(shownUrls(page)).toHaveCount(3);
    });

    test("Enter on a partly typed tag searches the tag it suggests", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const field = page.locator("nav").getByPlaceholder("Search tags or paste a url");
        await field.fill("playw");
        await expect(page.locator("nav .suggestion-tag")).toHaveText(["playwright", "word:playw"]);
        await field.press("Enter");
        await page.waitForURL((url) => url.searchParams.get("query") === "playwright");
        await expect(shownUrls(page)).toHaveCount(1);
    });

    test("what you searched for stays in the field, also when you search it again", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        const field = page.locator("nav").getByPlaceholder("Search tags or paste a url");
        const search = page.locator("nav").getByRole("button", { name: "search" });
        await field.fill("docs");
        await search.click();
        await expect(shownUrls(page)).toHaveCount(1);
        await expect.poll(() => shownPills(page)).toEqual(["docs"]);
        await expect(field).toHaveValue("");

        const searched = page.waitForResponse((response) => response.url().includes("query=docs"));
        await search.click();
        await searched;
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownPills(page)).toEqual(["docs"]);
        await page.close();
    });

    test("a word none of your tags match is searched for in titles and urls", async ({
        browser,
    }) => {
        const own = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const [one, two] = testSites;
        for (const { url } of [one, two]) {
            await createTack(own.context.request, { inputString: `${url} #reading` });
        }
        const page = await own.context.newPage();
        await page.goto(`/profile/${own.username}`);
        await page.locator("nav").getByPlaceholder("Search tags or paste a url").fill("Two");
        await expect(page.locator("nav .suggestion-tag")).toHaveText(["word:two"]);
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\?query=word(:|%3A)two$/);
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownHrefs(page)).toEqual(lower(two.url));
        await expect.poll(() => shownPills(page)).toEqual(["word:two"]);

        const summary = page.locator(".profile-summary .search-summary");
        await summary.getByRole("button", { name: "Remove word:two from the search" }).click();
        await page.waitForURL(`/profile/${own.username}`);
        await expect(shownUrls(page)).toHaveCount(2);
    });

    test("a word is searched for the same before your tags have loaded", async () => {
        const page = await context.newPage();
        // the tags never arrive
        await page.route("**/api/user/tags", () => {});
        await page.goto(`/profile/${username}`);
        const field = page.locator("nav").getByPlaceholder("Search tags or paste a url");
        await field.fill("playw");
        await expect(page.locator("nav .suggestion-tag")).toHaveText(["word:playw"]);
        await field.press("Enter");
        await expect(page).toHaveURL(/\?query=word(:|%3A)playw$/);
        // tags count too, so the tack tagged playwright is found
        await expect(shownUrls(page)).toHaveCount(1);
    });

    test("find the tacks with no tags, and tag one", async ({ browser }) => {
        const own = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const [untagged, tagged] = [invalidUrl(), invalidUrl()];
        await createTack(own.context.request, { inputString: untagged });
        await createTack(own.context.request, { inputString: `${tagged} #reading` });
        const page = await own.context.newPage();
        await page.goto(`/profile/${own.username}`);
        await expect(shownUrls(page)).toHaveCount(2);

        await page.locator("nav").getByPlaceholder("Search tags or paste a url").click();
        await page.locator("nav .suggestion-tag", { hasText: "is:untagged" }).click();
        await page.locator("nav").getByRole("button", { name: "search", exact: true }).click();
        await expect(page).toHaveURL(/\?query=is(:|%3A)untagged$/);
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownHrefs(page)).toEqual(lower(untagged));

        await page.getByRole("button", { name: "Edit tags" }).click();
        await page.locator(".edit-tags").getByPlaceholder("tags").fill("later");
        await page.getByRole("button", { name: "save" }).click();
        await expect(page.locator(".tack .tag")).toHaveText(["later"]);
        await page.reload();
        await expect(page.locator(".profile-summary")).toContainText("showing 0 of 2");
    });

    test("find the tacks saved in the last 7 days", async ({ browser }) => {
        const own = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const [recent, old] = [invalidUrl(), invalidUrl()];
        await createTack(own.context.request, { inputString: `${recent} #reading` });
        await importTackFrom(own.context.request, {
            url: old,
            tags: ["reading"],
            savedAt: new Date("2020-05-31T12:00:00Z"),
        });
        const page = await own.context.newPage();
        await page.goto(`/profile/${own.username}`);
        await expect(shownUrls(page)).toHaveCount(2);

        await page.locator("nav").getByPlaceholder("Search tags or paste a url").click();
        await page.locator("nav .suggestion-tag", { hasText: "saved:week" }).click();
        await expect.poll(() => shownPills(page)).toEqual(["saved:week"]);
        await page.locator("nav").getByRole("button", { name: "search", exact: true }).click();
        await expect(page).toHaveURL(/\?query=saved(:|%3A)week$/);
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownHrefs(page)).toEqual(lower(recent));
    });

    test("find the tacks from a site by typing its domain", async ({ browser }) => {
        const own = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const [wanted, other] = [invalidUrl(), invalidUrl()];
        await createTack(own.context.request, { inputString: wanted });
        await createTack(own.context.request, { inputString: other });
        const site = new URL(wanted).host;
        const page = await own.context.newPage();
        await page.goto(`/profile/${own.username}`);
        await expect(shownUrls(page)).toHaveCount(2);

        await page.locator("nav").getByPlaceholder("Search tags or paste a url").fill(site);
        await page.locator("nav .suggestion-tag", { hasText: `site:${site}` }).click();
        await expect.poll(() => shownPills(page)).toEqual([`site:${site}`]);
        await page.locator("nav").getByRole("button", { name: "search", exact: true }).click();
        await expect(page).toHaveURL(/\?query=site(:|%3A)/);
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownHrefs(page)).toEqual(lower(wanted));
    });

    test("a pill's menu excludes it", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=testing react`);
        await page.locator("nav").getByRole("button", { name: "react: options" }).click();
        await page.locator("nav").getByRole("menuitem", { name: "Exclude (without)" }).click();
        await expect.poll(() => shownPills(page)).toEqual(["testing", "-react"]);
        await page.locator("nav").getByPlaceholder("Search tags or paste a url").press("Enter");
        await page.waitForURL((url) => url.searchParams.get("query") === "testing -react");
        await expect(shownUrls(page)).toHaveCount(2);
    });

    test("only without: everything except that tag", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=-testing`);
        await expect(shownUrls(page)).toHaveCount(1);
        expect(await shownHrefs(page)).toEqual(lower(urls.docs));
    });

    test("a query the boxes can't hold still searches, shown as text with Clear", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=docs | (react later)`);
        await expect(shownUrls(page)).toHaveCount(2);
        const summary = page.locator(".profile-summary");
        await expect(summary).toContainText("docs | react later");
        await summary.getByRole("link", { name: "Clear" }).click();
        await page.waitForURL(`/profile/${username}`);
    });

    test("with the suggestions open, nothing scrolls sideways", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=testing (react | playwright) -later`);
        await page.locator("nav").getByPlaceholder("Search tags or paste a url").click();
        await expect(page.locator("nav .search-panel")).toBeVisible();
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    });
});
