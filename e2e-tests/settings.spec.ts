import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";

test.describe("settings", () => {
    test("your name opens settings, where you log out", async ({ browser }) => {
        const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto(`/profile/${username}`);
        // the header has no log out of its own
        await expect(page.locator("nav").getByRole("button", { name: "Logout" })).toHaveCount(0);

        await page.locator("nav").getByRole("link", { name: username }).click();
        await page.waitForURL("/settings");
        await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

        await page.getByRole("button", { name: "Log out" }).click();
        await expect(page.locator("nav").getByRole("link", { name: "Sign Up" })).toBeVisible();
        await expect(page.locator("nav").getByRole("link", { name: username })).toHaveCount(0);
    });

    test("settings links to your tags, where you rename them", async ({ browser }) => {
        const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto("/settings");
        await page.getByRole("link", { name: "Your tags" }).click();
        await page.waitForURL("/explore");
        await expect(page.getByRole("heading", { name: "Your tags" })).toBeVisible();
    });

    test("settings links to the docs, for using tack from scripts and agents", async ({
        browser,
    }) => {
        const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto("/settings");
        // in the page: the footer has a "docs" too, and the header one while the session loads
        await page.locator("main").getByRole("link", { name: "Docs" }).click();
        await page.waitForURL("/docs");
    });

    test("logged out, settings asks you to log in", async ({ browser }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/settings");
        await page.waitForURL("/login");
    });
});
