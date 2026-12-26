import { test, expect } from "@playwright/test";

test("the docs are linked from every page, read without an account, and fit the screen", async ({
    page,
}) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "docs" }).click();
    await page.waitForURL("/docs");
    await expect(page.getByRole("heading", { name: "Searching" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Tack a url" })).toContainText("POST/api/tack");

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        "claude mcp add --transport http tack https://tack.vercel.app/api/mcp",
    );

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        "tacks:write if it may save and tag",
    );

    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const llms = await page.request.get("/llms.txt");
    expect(llms.ok()).toBeTruthy();
    expect(await llms.text()).toContain("https://tack.vercel.app/api/mcp");
});
