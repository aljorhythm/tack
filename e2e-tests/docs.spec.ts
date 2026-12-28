import { test, expect } from "@playwright/test";

test(
    "the docs are linked from every page, read without an account, and fit the screen",
    { tag: "@deployed" },
    async ({ page }) => {
        await page.goto("/");
        await page.getByRole("contentinfo").getByRole("link", { name: "docs" }).click();
        await page.waitForURL("/docs");
        await expect(page.getByRole("heading", { name: "Searching" })).toBeVisible();
        await expect(page.getByRole("region", { name: "Tack a url" })).toContainText(
            "POST/api/tack",
        );

        await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
            "claude mcp add --transport http tack https://tack.vercel.app/api/mcp",
        );

        await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
            "tacks:write if it may save and tag",
        );

        await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
            "add a custom connector with this address",
        );

        await expect(page.getByRole("region", { name: "Agents (MCP)" })).toContainText(
            "npx skills add https://tack.vercel.app",
        );

        const keys = page.getByRole("region", { name: "API keys", exact: true });
        await expect(keys).toContainText("tacks:delete");
        await expect(keys).toContainText("https://tack.vercel.app/api/key-tokens");
        await expect(keys.getByRole("link", { name: "settings" })).toHaveAttribute(
            "href",
            "/settings",
        );

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        const llms = await page.request.get("/llms.txt");
        expect(llms.ok()).toBeTruthy();
        const guide = await llms.text();
        expect(guide).toContain("https://tack.vercel.app/api/mcp");
        expect(guide).toContain("https://tack.vercel.app/api/key-tokens");
        expect(guide).toContain("/.well-known/agent-skills/tack/SKILL.md");
    },
);
