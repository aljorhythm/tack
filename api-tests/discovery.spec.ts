import { test, expect } from "@playwright/test";
import { PUBLIC_URL } from "../lib/shared/public-url";

// How agents and crawlers find the docs without knowing the urls.

test("robots.txt lets crawlers in, keeps them out of people's pages and the API, and names the sitemap", async ({
    request,
}) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    const robots = await response.text();
    expect(robots).toContain("Allow: /api/openapi");
    for (const path of ["/api/", "/profile/", "/settings", "/login"]) {
        expect(robots).toContain(`Disallow: ${path}`);
    }
    expect(robots.split("\n")).toContain(`Sitemap: ${PUBLIC_URL}/sitemap.xml`);
});

test("the sitemap lists home, the docs and the privacy policy", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const sitemap = await response.text();
    for (const path of ["/", "/docs", "/privacy"]) {
        expect(sitemap).toContain(`<loc>${PUBLIC_URL}${path}</loc>`);
    }
});

test("people read tagpin and pins, not the old name", async ({ request }) => {
    for (const path of ["/", "/privacy", "/login", "/signup"]) {
        const html = await (await request.get(path)).text();
        const words = html
            .replace(/<script[\s\S]*?<\/script>/g, "")
            .replace(/<(?!meta)[^>]*>/g, " ");
        expect(words, path).toMatch(/tagpin/);
        expect(words, path).not.toMatch(/\btack/i);
    }
});

test("every page says what tack is, and links to the API description, the docs and llms.txt", async ({
    request,
}) => {
    for (const path of ["/", "/docs", "/login"]) {
        const html = await (await request.get(path)).text();
        expect(html, path).toMatch(/<meta name="description" content="[^"]+"/);
        expect(html, path).toContain('<link rel="service-desc" href="/api/openapi"');
        expect(html, path).toContain('<link rel="help" href="/docs"');
        expect(html, path).toContain('<link rel="alternate" href="/llms.txt"');
    }
    const docs = await (await request.get("/docs")).text();
    expect(docs).toMatch(/<meta name="description" content="[^"]*API[^"]*"/);
});
