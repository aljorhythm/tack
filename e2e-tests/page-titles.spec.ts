import { expect, test } from "@playwright/test";
import { signUp } from "../test-helpers/api-user";

test("pages say they are in English, for screen readers and translation", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a page's title says what it is, in tabs, history and shared links", async ({ page }) => {
    const titles = async (pages: Record<string, string>) => {
        for (const [path, title] of Object.entries(pages)) {
            await page.goto(path);
            await expect(page, path).toHaveTitle(title);
        }
    };
    await titles({
        "/": "tagpin: save links with tags",
        "/login": "Log in · tagpin",
        "/signup": "Sign up · tagpin",
        "/login/link?code=used": "Log in on this device · tagpin",
        "/explore": "Your tags · tagpin",
        "/docs": "Docs · tagpin",
        "/privacy": "Privacy policy · tagpin",
        "/oauth/authorize": "Connect an app · tagpin",
    });

    const { username } = await signUp(page.request);
    await titles({
        "/settings": "Settings · tagpin",
        [`/profile/${username}`]: `@${username} · tagpin`,
        // the searches in your history are told apart
        [`/profile/${username}?query=testing|react`]: `testing | react · @${username} · tagpin`,
    });
});
