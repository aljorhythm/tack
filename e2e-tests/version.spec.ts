import { test, expect } from "@playwright/test";

test(
    "footer shows the running commit, linking to it on GitHub, and when it was built",
    { tag: "@deployed" },
    async ({ page }) => {
        await page.goto("/");
        const version = page.locator("footer .app-version");
        await expect(version).toBeVisible();

        const commit = version.locator("a");
        await expect(commit).toHaveText(/^[0-9a-f]{7}$/);
        await expect(commit).toHaveAttribute(
            "href",
            /^https:\/\/github\.com\/aljorhythm\/tack\/commit\/[0-9a-f]{40}$/,
        );
        await expect(version).toContainText(/built (just now|\d+ \w+ ago|yesterday)/);
    },
);
