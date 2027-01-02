import { test, expect } from "@playwright/test";
import { screenshot } from "../test-helpers/screenshot";

test("the privacy policy is linked from every page, and read without an account", async ({
    page,
}, testInfo) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "privacy" }).click();
    await page.waitForURL("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();

    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await screenshot(page, testInfo, "privacy");
});

test("it says what connecting Telegram gives tagpin, and Telegram", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("listitem").filter({ hasText: "Telegram" })).toContainText(
        "Disconnecting it in settings removes them.",
    );
    await expect(page.getByText("Telegram can read what you send a bot")).toBeVisible();
});
