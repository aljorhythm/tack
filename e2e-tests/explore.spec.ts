import type { TestTack } from "../test-helpers/tacks";
import { createTacks, createTestTacks, invalidUrl } from "../test-helpers/tacks";
import type { BrowserContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import type { PopularTag } from "../lib/tacks/tack";
import e2eTestHelper from "../test-helpers/e2e-user";
import { screenshot } from "../test-helpers/screenshot";
import { present } from "../test-helpers/present";

test.describe.serial("explore tacks", () => {
    let testTacks: { [key: string]: TestTack };
    let tagsAggregate: { [key: string]: { count: number } } = {};
    let expectedPopularTags: PopularTag[] = [];
    let context: BrowserContext;
    let username: string;

    test.beforeAll(async ({ browser }) => {
        const details = await e2eTestHelper.newContextSignUpAndLogin(browser);
        context = details.context;
        username = details.username;
        testTacks = await createTestTacks(context.request, undefined);

        for (const [_, testTack] of Object.entries(testTacks)) {
            for (const tag of testTack.tags) {
                tagsAggregate[tag] = tagsAggregate[tag] || {
                    count: 0,
                };

                tagsAggregate[tag].count += 1;
            }
        }

        expectedPopularTags = Object.entries(tagsAggregate)
            .map((entry) => {
                return { tag: entry[0], count: entry[1].count };
            })
            .sort((t1, t2) => {
                return t2.count - t1.count;
            });
    });

    test("should show tags with counts at /explore, most used first", async ({}, testInfo) => {
        const page = await context.newPage();
        await page.goto(`/explore`);
        await expect(page.getByRole("heading", { name: "Your tags" })).toBeVisible();
        const tiles = page.locator(".popular-tags .popular-tag");
        await expect(tiles).toHaveCount(expectedPopularTags.length);

        const received = await Promise.all(
            Array.from({ length: expectedPopularTags.length }).map(async (_, i) => {
                const tile = tiles.nth(i);
                const [tag, count] = await Promise.all([
                    tile.locator(".tag").innerText(),
                    tile.locator(".count").innerText(),
                ]);
                return { tag, count: parseInt(count) };
            }),
        );
        // most used first, then by name
        const sorted = [...expectedPopularTags].sort(
            (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
        );
        expect(received).toEqual(sorted);
        await screenshot(page, testInfo, "explore");
    });

    test("each tag is a link to your profile filtered by it", async () => {
        const page = await context.newPage();
        await page.goto(`/explore`);
        const first = page.locator(".popular-tags .popular-tag").first();
        const tag = await first.locator(".tag").innerText();
        await expect(first).toHaveAttribute("href", `/profile/${username}?query=${tag}`);
        await first.click();
        await page.waitForURL(`/profile/${username}?query=${tag}`);
    });

    test("a tag's name and count don't run together, at any width", async () => {
        const page = await context.newPage();
        await page.goto(`/explore`);
        const tiles = page.locator(".popular-tags .popular-tag");
        await expect(tiles.first()).toBeVisible();
        for (let i = 0; i < (await tiles.count()); i++) {
            const name = present(await tiles.nth(i).locator(".tag").boundingBox());
            const count = present(await tiles.nth(i).locator(".count").boundingBox());
            expect(
                count.x - (name.x + name.width),
                await tiles.nth(i).innerText(),
            ).toBeGreaterThanOrEqual(8);
        }
        // and the page doesn't scroll sideways
        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
    });
});

test.describe("rename tags", () => {
    test("rename a tag, or merge it into one you already have", async ({ browser }) => {
        const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        await createTacks(context.request, [
            { inputString: `${invalidUrl()} #gitflow` },
            { inputString: `${invalidUrl()} #git-flow` },
            { inputString: `${invalidUrl()} #git-flow #reading` },
        ]);
        const page = await context.newPage();
        await page.goto(`/explore`);
        const tiles = page.locator(".popular-tags .popular-tag");
        const shown = () => tiles.allInnerTexts();

        // a new name you don't have: rename
        await page.getByRole("button", { name: "Rename reading" }).click();
        const readingName = page.getByRole("textbox", { name: "New name for reading" });
        await expect(readingName).toHaveValue("reading");
        await readingName.fill("#Later");
        await page.getByRole("button", { name: "Rename", exact: true }).click();
        await expect.poll(shown).toEqual(["git-flow\n2", "gitflow\n1", "later\n1"]);

        // the name of a tag you have: merge
        await page.getByRole("button", { name: "Rename gitflow" }).click();
        await page.getByRole("textbox", { name: "New name for gitflow" }).fill("git-flow");
        await page.getByRole("button", { name: "Merge into git-flow" }).click();
        await expect.poll(shown).toEqual(["git-flow\n3", "later\n1"]);

        // Escape leaves the name as it was
        await page.getByRole("button", { name: "Rename later" }).click();
        await page.getByRole("textbox", { name: "New name for later" }).fill("soon");
        await page.keyboard.press("Escape");
        await expect(page.getByRole("textbox", { name: "New name for later" })).toHaveCount(0);
        await expect.poll(shown).toEqual(["git-flow\n3", "later\n1"]);
    });

    test("a name with a space isn't taken", async ({ browser }) => {
        const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        await createTacks(context.request, [{ inputString: `${invalidUrl()} #gitflow` }]);
        const page = await context.newPage();
        await page.goto(`/explore`);
        await page.getByRole("button", { name: "Rename gitflow" }).click();
        await page.getByRole("textbox", { name: "New name for gitflow" }).fill("git flow");
        await expect(page.getByRole("button", { name: "Rename", exact: true })).toBeDisabled();
        await expect(page.getByText("A tag is one word, without spaces")).toBeVisible();
    });
});
