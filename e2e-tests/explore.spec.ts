import type { TestTack } from "../test-helpers/tacks";
import { createTestTacks } from "../test-helpers/tacks";
import type { BrowserContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import type { PopularTag } from "../pages/api/user/types";
import e2eTestHelper from "../test-helpers/e2e-user";

test.describe.serial("explore tacks", async () => {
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

    test("should show tags with counts at /explore, most used first", async () => {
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
            const name = (await tiles.nth(i).locator(".tag").boundingBox())!;
            const count = (await tiles.nth(i).locator(".count").boundingBox())!;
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
