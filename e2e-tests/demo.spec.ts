import { test, expect } from "@playwright/test";

test("from home, the demo works without an account and sends nothing to the server", async ({
    page,
}) => {
    await page.goto("/");
    const calls: string[] = [];
    await page.getByRole("link", { name: "Try the demo" }).click();
    await page.waitForURL("/demo");
    // the home page's navbar may still be asking who is signed in
    await expect(page.locator(".tack").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    page.on("request", (request) => {
        if (new URL(request.url()).pathname.startsWith("/api/")) {
            calls.push(request.url());
        }
    });
    const tacks = page.locator(".tack");
    const total = await tacks.count();
    const field = page.locator(".navbar-field input").first();

    // search, and back to all of them
    await field.fill("testing");
    await page.keyboard.press("Enter");
    await page.waitForURL("/demo?query=testing");
    await expect(page.locator(".profile-summary")).toContainText(`of ${total}`);
    const found = await tacks.count();
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThan(total);
    await page.getByRole("navigation", { name: "Tags" }).getByRole("link", { name: "All" }).click();
    await expect(tacks).toHaveCount(total);

    // tack a url, then delete it
    await field.fill("https://example.invalid/demo mine");
    await page.locator("nav").getByRole("button", { name: "tack" }).click();
    await expect(tacks).toHaveCount(total + 1);
    await expect(tacks.first()).toContainText("https://example.invalid/demo");
    await expect(tacks.first().locator(".tag")).toHaveText(["mine"]);
    await tacks.first().getByRole("button", { name: "Delete" }).click();
    await expect(tacks).toHaveCount(total);

    // nothing scrolls sideways
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(calls).toEqual([]);
});

test("a link to a search in the demo opens with that search", async ({ page }) => {
    await page.goto("/demo?query=testing");
    await expect(page.locator(".profile-summary")).toContainText("showing");
    for (const tags of await page.locator(".tack .tags").allTextContents()) {
        expect(tags).toContain("testing");
    }
});
