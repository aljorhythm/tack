import { test, expect } from "@playwright/test";
import { readFile } from "fs/promises";
import { ARCHIVE } from "../lib/tacks/archive";
import e2eTestHelper from "../test-helpers/e2e-user";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { present } from "../test-helpers/present";

test.describe("export and import tacks", () => {
    test(
        "download my tacks from settings and import them into another account",
        { tag: "@deployed" },
        async ({ browser }) => {
            const source = await e2eTestHelper.newContextSignUpAndLogin(browser);
            const urls = [invalidUrl(), invalidUrl()];
            await createTack(source.context.request, { inputString: `${urls[0]} #one #two` });
            await createTack(source.context.request, { inputString: `${urls[1]} #three` });

            const sourcePage = await source.context.newPage();
            await sourcePage.goto("/settings");
            const [download] = await Promise.all([
                sourcePage.waitForEvent("download"),
                sourcePage.locator(".export-tacks").click(),
            ]);
            expect(download.suggestedFilename()).toMatch(/^tack-export-.+\.json$/);
            const path = present(await download.path());
            const archive = ARCHIVE.parse(JSON.parse(await readFile(path, "utf8")));
            expect(archive.tacks.length).toBe(2);

            const target = await e2eTestHelper.newContextSignUpAndLogin(browser);
            const targetPage = await target.context.newPage();
            await targetPage.goto("/settings");
            await targetPage.locator(".import-tacks input[type=file]").setInputFiles(path);
            await expect(targetPage.locator("text=imported 2 tacks")).toBeVisible();
            await targetPage.locator(".import-tacks input[type=file]").setInputFiles(path);
            await expect(
                targetPage.locator("text=imported 0 tacks, 2 already there"),
            ).toBeVisible();

            await targetPage.goto(`/profile/${target.username}`);
            for (const url of urls) {
                await expect(targetPage.locator(`.tack:has-text("${url}")`)).toBeVisible();
            }
            await expect(targetPage.locator(".tack")).toHaveCount(2);
        },
    );

    test("shows an error for a file that is not a tack export", async ({ browser }) => {
        const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto("/settings");
        await page.locator(".import-tacks input[type=file]").setInputFiles({
            name: "nope.json",
            mimeType: "application/json",
            buffer: Buffer.from("this is not json"),
        });
        await expect(page.locator("text=import failed")).toBeVisible();
    });

    test("a profile has no download or import, your own included: they're in settings", async ({
        browser,
    }) => {
        const owner = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const ownerPage = await owner.context.newPage();
        await ownerPage.goto(`/profile/${owner.username}`);
        await expect(ownerPage.locator(".copy-to-clipboard")).toBeVisible();
        await expect(ownerPage.locator(".export-tacks")).toHaveCount(0);
        await expect(ownerPage.locator(".import-tacks")).toHaveCount(0);

        await ownerPage.goto("/settings");
        await expect(ownerPage.locator(".export-tacks")).toBeVisible();
        await expect(ownerPage.locator(".import-tacks")).toBeVisible();
    });
});
