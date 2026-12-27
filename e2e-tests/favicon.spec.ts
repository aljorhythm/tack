import { test, expect } from "@playwright/test";

test.describe("tack's icon", () => {
    test(
        "pages link the tab icon (svg, with an ico fallback) and the home-screen icon",
        { tag: "@deployed" },
        async ({ page }) => {
            await page.goto("/");
            await expect(
                page.locator('head link[rel="icon"][type="image/svg+xml"]'),
            ).toHaveAttribute("href", "/favicon.svg");
            await expect(page.locator('head link[rel="icon"][sizes="any"]')).toHaveAttribute(
                "href",
                "/favicon.ico",
            );
            await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveAttribute(
                "href",
                "/apple-touch-icon.png",
            );
        },
    );

    test("the icon files are served", { tag: "@deployed" }, async ({ request }) => {
        for (const [path, type] of [
            ["/favicon.svg", "image/svg+xml"],
            ["/favicon.ico", "image/"],
            ["/apple-touch-icon.png", "image/png"],
        ] as const) {
            const response = await request.get(path);
            expect(response.status(), path).toBe(200);
            expect(response.headers()["content-type"], path).toContain(type);
        }
    });
});
