import type { BrowserContext, Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { present } from "../test-helpers/present";

// Tag counts for these tacks: testing 3, reading 2, then one each of later and many more tags,
// enough to overflow a phone's width.
const manyTags = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel"];
const tackInputs = () => [
    `${invalidUrl()} #testing #reading`,
    `${invalidUrl()} #testing #reading #later`,
    `${invalidUrl()} #testing ${manyTags.map((t) => `#${t}`).join(" ")}`,
];

function tagsNav(page: Page) {
    return page.getByRole("navigation", { name: "Tags" });
}

test.describe("tag sidebar on a profile", () => {
    let username: string;
    let context: BrowserContext;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        username = details.username;
        context = details.context;
        for (const inputString of tackInputs()) {
            await createTack(context.request, { inputString });
        }
    });

    test("shows the profile's tags with counts, most used first, to a logged out visitor", async ({
        browser,
    }) => {
        const visitor = await browser.newContext();
        const page = await visitor.newPage();
        await page.goto(`/profile/${username}`);

        const nav = tagsNav(page);
        await expect(nav.locator(".tag-name")).toHaveText([
            "testing",
            "reading",
            ...manyTags,
            "later", // ties sort by name
        ]);
        await expect(nav.locator(".tag-count")).toHaveText([
            "3",
            "2",
            "1",
            ...manyTags.map(() => "1"),
        ]);
        await expect(nav.getByRole("link", { name: "All" })).toHaveAttribute(
            "aria-current",
            "true",
        );
        await visitor.close();
    });

    test("clicking a tag filters the profile and marks the tag; clicking it again clears", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await expect(page.locator(".tack")).toHaveCount(3);

        const nav = tagsNav(page);
        const reading = nav.getByRole("link", { name: /^reading/ });
        await reading.click();
        await page.waitForURL(`/profile/${username}?query=reading`);
        await expect(page.locator(".tack")).toHaveCount(2);
        await expect(page.getByText("showing 2 of 3")).toBeVisible();
        await expect(reading).toHaveAttribute("aria-current", "true");
        await expect(nav.getByRole("link", { name: /^testing/ })).not.toHaveAttribute(
            "aria-current",
        );
        await expect(nav.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");

        await reading.click();
        await page.waitForURL(`/profile/${username}`);
        await expect(page.locator(".tack")).toHaveCount(3);
        await expect(reading).not.toHaveAttribute("aria-current");
    });

    test("with a query, shows the tags of the tacks it finds and how many have each; a tag it leaves out stays, at 0", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}?query=${encodeURIComponent("reading -later")}`);
        await expect(page.locator(".tack")).toHaveCount(1);

        const nav = tagsNav(page);
        await expect(nav.locator(".tag-name")).toHaveText(["reading", "testing", "later"]);
        await expect(nav.locator(".tag-count")).toHaveText(["1", "1", "0"]);
        const later = nav.getByRole("link", { name: /^later/ });
        await expect(later).toHaveAttribute("data-excluded", "");

        await later.click();
        await page.waitForURL(`/profile/${username}?query=reading`);
        await expect(nav.locator(".tag-name")).toHaveText(["reading", "testing", "later"]);
        await expect(nav.locator(".tag-count")).toHaveText(["2", "2", "1"]);
    });

    test("tags sit beside the tacks on desktop and in a row above them on a phone, without the page scrolling sideways", async () => {
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);

        const nav = tagsNav(page);
        const navBox = present(await nav.boundingBox());
        const tackBox = present(await page.locator(".tack").first().boundingBox());
        const phone = present(page.viewportSize()).width < 768;
        if (phone) {
            expect(navBox.y + navBox.height).toBeLessThanOrEqual(tackBox.y);
            const tagLinks = nav.getByRole("link");
            const first = present(await tagLinks.nth(0).boundingBox());
            const second = present(await tagLinks.nth(1).boundingBox());
            expect(second.y).toBe(first.y);
        } else {
            expect(navBox.x + navBox.width).toBeLessThanOrEqual(tackBox.x);
        }

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    });

    test("with a filter leaving few tacks, the list starts right under the profile header", async () => {
        const page = await context.newPage();
        // on a phone the tag chips sit between the header and the list, by design
        test.skip(present(page.viewportSize()).width < 768, "desktop layout only");
        // "later" matches 1 tack with 3 tags, so the sidebar is taller than the list
        await page.goto(`/profile/${username}?query=later`);
        await expect(page.locator(".tack")).toHaveCount(1);
        const header = present(await page.locator(".profile header").boundingBox());
        const firstTack = present(await page.locator(".tack").first().boundingBox());
        const gap = firstTack.y - (header.y + header.height);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(40);
    });
});

test("with many tags, lists the most used, and typing finds any other", async ({ browser }) => {
    const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
    const rare = Array.from({ length: 24 }, (_, i) => `rare-${String(i + 1).padStart(2, "0")}`);
    await createTack(context.request, { inputString: `${invalidUrl()} #often` });
    await createTack(context.request, {
        inputString: `${invalidUrl()} #often ${rare.map((t) => `#${t}`).join(" ")}`,
    });
    const page = await context.newPage();
    await page.goto(`/profile/${username}`);

    const nav = tagsNav(page);
    await expect(nav.locator(".tag-name")).toHaveText(["often", ...rare.slice(0, 19)]);
    await expect(nav.getByRole("button", { name: "Show 5 more" })).toBeAttached();

    const filter = nav.getByRole("searchbox", { name: "Filter tags" });
    // on a phone the tags are a row that scrolls sideways: typing goes back to its start
    const row = nav.getByRole("list");
    await row.evaluate((list) => (list.scrollLeft = list.scrollWidth));
    await filter.fill("rare");
    await expect.poll(() => row.evaluate((list) => list.scrollLeft)).toBe(0);
    await filter.fill("24");
    await expect(nav.locator(".tag-name")).toHaveText(["rare-24"]);
    await nav.getByRole("link", { name: /^rare-24/ }).click();
    await page.waitForURL(`/profile/${username}?query=rare-24`);
    await expect(page.locator(".tack")).toHaveCount(1);
    await expect(filter).toHaveValue("");
    await expect(nav.getByRole("link", { name: /^rare-24/ })).toHaveAttribute(
        "aria-current",
        "true",
    );
    await context.close();
});
