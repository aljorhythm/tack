import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import { createTack, invalidUrl } from "../test-helpers/tacks";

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
        const tags: Record<keyof typeof urls, string> = {
            reactTesting: "#testing #react",
            playwrightTesting: "#testing #playwright",
            reactLater: "#testing #react #later",
            vueTesting: "#testing #vue",
            docs: "#docs",
        };
        for (const [name, tagString] of Object.entries(tags)) {
            await createTack(context.request, {
                inputString: `${urls[name as keyof typeof urls]} ${tagString}`,
            });
        }
    });

    const pills = (page: Page) => page.locator("nav .tag-pill");
    const shownUrls = (page: Page) => page.locator(".tack .url");
    // the browser lowercases a link's host
    const shownHrefs = async (page: Page) =>
        (
            await shownUrls(page).evaluateAll((links) =>
                links.map((a) => (a as HTMLAnchorElement).href),
            )
        ).sort();
    const lower = (...list: string[]) => list.map((url) => url.toLowerCase()).sort();

    async function pick(page: Page, typed: string, button: RegExp | string) {
        await page.locator("nav").getByPlaceholder("Filter by tags").fill(typed);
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
        await page.locator("nav >> .search-mode").click();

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
        expect(await shownPills(page)).toEqual([
            "testing",
            "and",
            "[",
            "react",
            "or",
            "playwright",
            "-later",
        ]);

        await summary.getByRole("button", { name: "Remove later from the search" }).click();
        await page.waitForURL(
            (url) => url.searchParams.get("query") === "testing (react | playwright)",
        );
        await expect(shownUrls(page)).toHaveCount(3);
    });

    test("Enter on a partly typed tag searches the tag it suggests", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await page.locator("nav >> .search-mode").click();
        const field = page.locator("nav").getByPlaceholder("Filter by tags");
        await field.fill("playw");
        await expect(page.locator("nav .suggestion-tag")).toHaveText(["playwright"]);
        await field.press("Enter");
        await page.waitForURL((url) => url.searchParams.get("query") === "playwright");
        await expect(shownUrls(page)).toHaveCount(1);
    });

    test("a pill's menu excludes it", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=testing react`);
        await page.locator("nav").getByRole("button", { name: "react: options" }).click();
        await page.locator("nav").getByRole("menuitem", { name: "Exclude (without)" }).click();
        expect(await shownPills(page)).toEqual(["testing", "-react"]);
        await page.locator("nav").getByPlaceholder("Filter by tags").press("Enter");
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
        await page.locator("nav").getByPlaceholder("Filter by tags").click();
        await expect(page.locator("nav .search-panel")).toBeVisible();
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    });
});
