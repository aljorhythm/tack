import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { z } from "zod";
import { signUp } from "../test-helpers/api-user";
import { createTack, invalidUrl } from "../test-helpers/tacks";

// What axe finds wrong on a page: text too faint to read, things a keyboard can't reach, no heading…
async function problems(page: Page, path: string): Promise<string[]> {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const found: unknown = await page.evaluate(
        "axe.run().then(({ violations }) => violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`))",
    );
    return z.array(z.string()).parse(found);
}

test("your pins, tags and settings are usable by anyone, as far as axe can tell", async ({
    page,
}) => {
    const { username } = await signUp(page.request);
    // ten, as axe doesn't judge the contrast of a single character: a count under 10
    for (let i = 0; i < 10; i++) {
        await createTack(page.request, { inputString: `${invalidUrl()} #testing` });
    }
    for (const path of [`/profile/${username}`, "/explore", "/settings"]) {
        expect.soft(await problems(page, path), path).toEqual([]);
    }
});

test("so are the docs", async ({ page }) => {
    expect(await problems(page, "/docs")).toEqual([]);
});

test("so are the pages you see before logging in", async ({ page }) => {
    for (const path of ["/", "/login", "/signup", "/privacy", "/nothing-here"]) {
        expect.soft(await problems(page, path), path).toEqual([]);
    }
});
