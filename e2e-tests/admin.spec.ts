import { test, expect } from "@playwright/test";
import { signInAsAdmin } from "../test-helpers/admin";
import e2eTestHelper from "../test-helpers/e2e-user";
import { hasFakeGoogle } from "../test-helpers/google";
import { screenshot } from "../test-helpers/screenshot";
import { createTack, invalidUrl } from "../test-helpers/tacks";

test("the admin goes from settings to analytics, which counts today's accounts", async ({
    browser,
    page,
}, testInfo) => {
    test.skip(!hasFakeGoogle, "the fake Google is in local test servers only");
    // someone signs up and saves a tack today
    const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
    await createTack(context.request, { inputString: `${invalidUrl()} #testing` });
    await context.close();

    await signInAsAdmin(page.request);
    await page.goto("/settings");
    await page.locator("main").getByRole("link", { name: "Admin" }).click();
    await page.waitForURL("/admin");
    await page.getByRole("link", { name: "Analytics" }).click();
    await page.waitForURL("/admin/analytics");

    await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();
    await expect(page.getByRole("term")).toHaveText([
        "Accounts",
        "New, 7 days",
        "New, 30 days",
        "Active, 7 days",
        "Active, 30 days",
    ]);
    const rows = page.getByRole("table").locator("tbody").getByRole("row");
    await expect(rows).toHaveCount(14);
    await expect(rows.first().getByRole("cell")).toHaveText([/^[1-9]\d*$/, /^[1-9]\d*$/]);
    await screenshot(page, testInfo, "analytics");
});

test("settings shows nobody else the admin pages", async ({ browser }) => {
    const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
    const page = await context.newPage();
    await page.goto("/settings");
    await expect(page.getByRole("link", { name: "Docs" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
    await context.close();
});
