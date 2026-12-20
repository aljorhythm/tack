import { test, expect } from "@playwright/test";
import { readFile } from "fs/promises";
import { ARCHIVE } from "../lib/tacks/archive";
import e2eTestHelper from "../test-helpers/e2e-user";
import { createTack, invalidUrl } from "../test-helpers/tacks";

test.describe("export and import tacks", async () => {
    test("download my tacks from my profile and import them into another account", async ({
        browser,
    }) => {
        const source = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const urls = [invalidUrl(), invalidUrl()];
        await createTack(source.context.request, { inputString: `${urls[0]} #one #two` });
        await createTack(source.context.request, { inputString: `${urls[1]} #three` });

        const sourcePage = await source.context.newPage();
        await sourcePage.goto(`/profile/${source.username}`);
        const [download] = await Promise.all([
            sourcePage.waitForEvent("download"),
            sourcePage.locator(".export-tacks").click(),
        ]);
        expect(download.suggestedFilename()).toMatch(/^tack-export-.+\.json$/);
        const path = (await download.path())!;
        const archive = ARCHIVE.parse(JSON.parse(await readFile(path, "utf8")));
        expect(archive.tacks.length).toBe(2);

        const target = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const targetPage = await target.context.newPage();
        await targetPage.goto(`/profile/${target.username}`);
        await expect(targetPage.locator(".tack")).toHaveCount(0);

        await targetPage.locator(".import-tacks input[type=file]").setInputFiles(path);
        await expect(targetPage.locator("text=imported 2 tacks")).toBeVisible();
        for (const url of urls) {
            await expect(targetPage.locator(`.tack:has-text("${url}")`)).toBeVisible();
        }
        await expect(targetPage.locator(".tack")).toHaveCount(2);

        await targetPage.locator(".import-tacks input[type=file]").setInputFiles(path);
        await expect(targetPage.locator("text=imported 0 tacks, 2 already there")).toBeVisible();
        await expect(targetPage.locator(".tack")).toHaveCount(2);
    });

    test("shows an error for a file that is not a tack export", async ({ browser }) => {
        const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        await page.locator(".import-tacks input[type=file]").setInputFiles({
            name: "nope.json",
            mimeType: "application/json",
            buffer: Buffer.from("this is not json"),
        });
        await expect(page.locator("text=import failed")).toBeVisible();
    });

    test("export and import are only on my own profile", async ({ browser }) => {
        const owner = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const ownerPage = await owner.context.newPage();
        await ownerPage.goto(`/profile/${owner.username}`);
        await expect(ownerPage.locator(".export-tacks")).toBeVisible();
        await expect(ownerPage.locator(".import-tacks")).toBeVisible();

        const publicPage = await (await browser.newContext()).newPage();
        await publicPage.goto(`/profile/${owner.username}`);
        await expect(publicPage.locator(`text=@${owner.username}`)).toBeVisible();
        await expect(publicPage.locator(".export-tacks")).toHaveCount(0);
        await expect(publicPage.locator(".import-tacks")).toHaveCount(0);

        const other = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const otherPage = await other.context.newPage();
        await otherPage.goto(`/profile/${owner.username}`);
        await expect(otherPage.locator(`text=@${owner.username}`)).toBeVisible();
        await expect(otherPage.locator(".export-tacks")).toHaveCount(0);
        await expect(otherPage.locator(".import-tacks")).toHaveCount(0);
    });
});
