import { test, expect } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";

// The old /tacks/search page is gone: navbar search and the profile's tag filter replace it.
// Old links still work by redirecting.
test.describe("old /tacks/search links", async () => {
    test("signed in: redirect to your own profile, filtered by the query", async ({ browser }) => {
        const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto("/tacks/search?query=testing devops");
        await page.waitForURL(`/profile/${username}?query=testing+devops`);
        await expect(page.locator("nav .tag-pill")).toHaveText(["testing", "devops"]);
    });

    test("signed in without a query: your profile", async ({ browser }) => {
        const { context, username } = await e2eTestHelper.newContextSignUpAndLogin(browser);
        const page = await context.newPage();
        await page.goto("/tacks/search");
        await page.waitForURL(`/profile/${username}`);
    });

    test("logged out: home", async ({ browser }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/tacks/search?query=testing");
        await page.waitForURL("/");
    });
});
