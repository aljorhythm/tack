import { test, expect } from "@playwright/test";
import { PUBLIC_URL } from "../lib/shared/public-url";

test("the docs are linked from every page, read without an account, and fit the screen", async ({
    page,
}) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "docs" }).click();
    await page.waitForURL("/docs");
    await expect(page.getByRole("heading", { name: "Searching" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Pin a url" })).toContainText("POST/api/tack");

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        `claude mcp add --transport http tagpin ${PUBLIC_URL}/api/mcp`,
    );

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        "tacks:write if it may save and tag",
    );

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        "add a custom connector with this address",
    );

    await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
        `npx skills add ${PUBLIC_URL}`,
    );

    const keys = page.getByRole("region", { name: "API keys", exact: true });
    await expect(keys).toContainText("tacks:delete");
    await expect(keys).toContainText(`${PUBLIC_URL}/api/key-tokens`);
    await expect(keys.getByRole("link", { name: "settings" })).toHaveAttribute("href", "/settings");

    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const llms = await page.request.get("/llms.txt");
    expect(llms.ok()).toBeTruthy();
    const guide = await llms.text();
    expect(guide).toContain(`${PUBLIC_URL}/api/mcp`);
    expect(guide).toContain(`${PUBLIC_URL}/api/key-tokens`);
    expect(guide).toContain("/.well-known/agent-skills/tagpin/SKILL.md");
});

test("a block on the docs has a button that copies it", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium lets a test read the clipboard");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/docs");
    await page.getByRole("button", { name: "Copy the MCP address" }).click();
    await expect(page.getByRole("status")).toHaveText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${PUBLIC_URL}/api/mcp`);
});
