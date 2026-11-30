// Desktop and phone screenshots of pages of a running local app, logged in as the demo user.
//
//   node scripts/screenshot.mjs [baseUrl] [path ...]
//
// Defaults: baseUrl http://localhost:$PORT (3100), paths /profile/demo and /explore.
// Writes screenshots/<page>-desktop.png and -phone.png and prints their paths.

import { mkdir } from "node:fs/promises";
import { chromium, devices } from "playwright";
import { DEFAULT_BASE_URL, DEMO, assertLocal, login } from "./demo.mjs";

const args = process.argv.slice(2);
const baseUrl = args[0]?.startsWith("http") ? args.shift() : DEFAULT_BASE_URL;
const paths = args.length ? args : [`/profile/${DEMO.username}`, "/explore"];
assertLocal(baseUrl);

const viewports = {
    desktop: { viewport: { width: 1280, height: 800 } },
    phone: devices["Pixel 5"],
};

const token = await login(baseUrl);
await mkdir("screenshots", { recursive: true });
const browser = await chromium.launch();
try {
    for (const path of paths) {
        const name = path.replace(/^\/+|\/+$/g, "").replace(/[^a-zA-Z0-9]+/g, "-") || "home";
        for (const [size, options] of Object.entries(viewports)) {
            const context = await browser.newContext(options);
            await context.addCookies([{ name: "token", value: token, url: baseUrl }]);
            const page = await context.newPage();
            await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
            const file = `screenshots/${name}-${size}.png`;
            await page.screenshot({ path: file, fullPage: true });
            console.log(file);
            await context.close();
        }
    }
} finally {
    await browser.close();
}
