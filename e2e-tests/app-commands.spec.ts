import { test, expect } from "@playwright/test";
import type { ContextDetails } from "../test-helpers/e2e-user";
import e2eTestHelper from "../test-helpers/e2e-user";

test.describe("keypresses", () => {
    let contextDetails: ContextDetails;
    test.beforeAll(async ({ browser }) => {
        contextDetails = await e2eTestHelper.newContextSignUpAndLogin(browser);
    });

    test("Ctrl+A focuses the navbar field", async () => {
        const page = await contextDetails.context.newPage();
        await page.goto("/");
        const field = page.locator("nav").getByPlaceholder("Search tags or paste a url");
        // the navbar shows the field once it knows who is signed in
        await field.waitFor();
        await page.locator("main").click();
        await expect(field).not.toBeFocused();

        await page.keyboard.press("Control+a");
        await expect(field).toBeFocused();
    });
});

export {};
