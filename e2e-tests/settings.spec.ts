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

    test(
        "make an API key with the scopes it needs, use it, and revoke it",
        { tag: "@deployed" },
        async ({ browser, request }) => {
            const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
            const page = await context.newPage();
            await page.goto("/settings");
            const keys = page.locator(".api-keys");
            await expect(keys.getByText("No keys yet.")).toBeVisible();

            await keys.getByRole("textbox", { name: "Key name" }).fill("my script");
            await keys.getByRole("checkbox", { name: /tacks:write/ }).check();
            await keys.getByRole("button", { name: "Make a key" }).click();
            const key = await keys.getByRole("textbox", { name: "New API key" }).inputValue();
            expect(key).toMatch(/^tack_/);
            await expect(keys.getByRole("listitem")).toContainText("tacks:read tacks:write");

            // the key works for a script, with no cookie
            const tacks = await request.get("/api/tack/tacks", { headers: { token: key } });
            expect(tacks.status()).toBe(200);

            // after a reload the key is listed, never shown
            await page.reload();
            await expect(keys.getByRole("listitem")).toContainText("my script");
            await expect(keys.getByRole("listitem")).toContainText(/last used \d{4}-\d{2}-\d{2}/);
            await expect(keys.getByRole("textbox", { name: "New API key" })).toHaveCount(0);
            await expect(page.getByText(key)).toHaveCount(0);

            page.once("dialog", (dialog) => void dialog.accept());
            await keys.getByRole("button", { name: "Revoke my script" }).click();
            await expect(keys.getByText("No keys yet.")).toBeVisible();
            const revoked = await request.get("/api/tack/tacks", { headers: { token: key } });
            expect(revoked.status()).toBe(401);
        },
    );

    test("logged out, settings asks you to log in", async ({ browser }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/settings");
        await page.waitForURL("/login");
    });
});
