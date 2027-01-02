import { test, expect } from "@playwright/test";

test.describe.serial("list tacks", () => {
    test("should see page not found", async ({ browser }) => {
        const page = await browser.newPage();
        await page.goto("/tacks");
        await expect(page.locator("main")).toContainText("404");
    });
});

test("a profile nobody has is a page not found, not an error", async ({ page }) => {
    const answer = await page.goto("/profile/nobody-has-this-name");
    expect(answer?.status()).toBe(404);
    await expect(page.locator("main")).toContainText("404");
});
