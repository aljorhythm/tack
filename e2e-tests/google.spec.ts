import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { faker } from "@faker-js/faker";
import { screenshot } from "../test-helpers/screenshot";
import { googleAnswer, googlePerson, hasFakeGoogle } from "../test-helpers/google";

test.skip(!hasFakeGoogle, "the fake Google is in local test servers only");

// Google's page: agrees at once, and sends the browser back
const agreeAs = (page: Page, person: ReturnType<typeof googlePerson>) =>
    page.route("https://accounts.google.com/**", (route) =>
        route.fulfill({
            contentType: "text/html",
            body: `<script>location.replace(${JSON.stringify(
                googleAnswer(route.request().url(), person),
            )})</script>`,
        }),
    );

test("sign in with Google, choose a username, and land on your profile", async ({
    page,
}, testInfo) => {
    await agreeAs(page, googlePerson());
    await page.goto("/login");
    await screenshot(page, testInfo, "login");
    await page.getByRole("button", { name: "Sign in with Google" }).click();
    await page.waitForURL("/login/username");

    const field = page.getByRole("textbox", { name: "Username" });
    await field.fill("two words");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
        "username must be non-empty alphanumeric",
    );

    await screenshot(page, testInfo, "choose-username");

    const username = faker.string.alphanumeric(12);
    await field.fill(username);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL(`/profile/${username}`);
    await expect(page.locator("nav").getByText(username)).toBeVisible();
});

test("the header's search field, showing up late, doesn't take what you type as your username", async ({
    page,
}) => {
    await agreeAs(page, googlePerson());
    // the header asks who you are before it shows the search field: answer once you're typing
    let answer = () => {};
    const typing = new Promise<void>((resolve) => (answer = resolve));
    await page.route("**/api/user", async (route) => {
        await typing;
        await route.continue();
    });
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in with Google" }).click();
    await page.waitForURL("/login/username");

    const field = page.getByRole("textbox", { name: "Username" });
    await field.click();
    await page.keyboard.type("ann");
    answer();
    const search = page.locator("nav").getByPlaceholder("Search tags or paste a url");
    await expect(search).toBeVisible();
    await page.keyboard.type("abel");
    await expect(field).toHaveValue("annabel");
    await expect(search).toHaveValue("");
});

test("the sign-up page offers it too, and a sign-in that fails says so", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
    await page.goto("/login?error=access_denied");
    await expect(page.locator("main").getByRole("alert")).toContainText(
        "Google sign-in didn't work",
    );
});
