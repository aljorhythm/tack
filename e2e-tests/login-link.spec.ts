import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";

test.describe("log in on another device", () => {
    test(
        "a link made in one browser logs another browser in, once",
        { tag: "@deployed" },
        async ({ browser }) => {
            const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
            const page = await context.newPage();
            await page.goto(`/profile/${username}`);
            // in settings, not the header
            const name = "Log in on another device";
            await expect(page.locator("nav").getByRole("button", { name })).toHaveCount(0);
            await page.locator("nav").getByRole("link", { name: username }).click();
            await page.waitForURL("/settings");

            await page.getByRole("button", { name: "Make a link" }).click();
            const dialog = page.getByRole("dialog", { name: "Log in on another device" });
            await expect(dialog.getByRole("img", { name: /QR code/ })).toBeVisible();
            await expect(dialog).toContainText("expires in 10 minutes");
            const url = await dialog.getByRole("textbox", { name: "Login link" }).inputValue();

            // another device: no cookies
            const other = await (await browser.newContext()).newPage();
            await other.goto(url);
            await other.getByRole("button", { name: `Log in as @${username}` }).click();
            await other.waitForURL(`/profile/${username}`);
            await expect(other.locator("nav").getByRole("link", { name: username })).toBeVisible();

            // a third browser can't use it again
            const third = await (await browser.newContext()).newPage();
            await third.goto(url);
            await expect(
                third.getByText("This link has expired or was already used"),
            ).toBeVisible();
        },
    );
});
