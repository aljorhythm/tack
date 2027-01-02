import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { test, expect } from "@playwright/test";
import { MongoMemoryServer } from "mongodb-memory-server";

async function freePort(): Promise<number> {
    const server = createServer();
    await new Promise<void>((listening) => server.listen(0, listening));
    const address = server.address();
    await new Promise((closed) => server.close(closed));
    if (address === null || typeof address === "string") {
        throw new Error("no port");
    }
    return address.port;
}

// The same build, on a port of its own, whose database stops once it has started: its pages really fail.
async function serverThatLostItsDatabase(): Promise<{ host: string; stop: () => void }> {
    const database = await MongoMemoryServer.create({ binary: { version: "6.0.14" } });
    const port = await freePort();
    const host = `http://localhost:${port}`;
    const app = spawn(
        process.execPath,
        ["scripts/with-dev-db.mjs", "next", "start", "-p", `${port}`],
        {
            env: {
                ...process.env,
                MONGODB_URI: `${database.getUri()}?serverSelectionTimeoutMS=500`,
            },
            stdio: "ignore",
        },
    );
    await expect(async () => {
        expect((await fetch(`${host}/api/health`)).ok).toBe(true);
    }).toPass({ timeout: 20_000 });
    await database.stop();
    return { host, stop: () => app.kill("SIGTERM") };
}

test("an address with nothing at it says so, and leads back to tagpin", async ({ page }) => {
    const answer = await page.goto("/tacks");
    expect(answer?.status()).toBe(404);
    await expect(page).toHaveTitle("Page not found · tagpin");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await page.getByRole("link", { name: "Go to tagpin's home page" }).click();
    await expect(page.getByRole("heading", { name: "tagpin saves links with tags" })).toBeVisible();
});

test("a profile nobody has is a page not found, not an error", async ({ page }) => {
    const answer = await page.goto("/profile/nobody-has-this-name");
    expect(answer?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("when tagpin fails, the page says so and leads back, and the browser doesn't break it", async ({
    page,
}) => {
    const failing = await serverThatLostItsDatabase();
    try {
        const answer = await page.goto(`${failing.host}/profile/anyone`);
        expect(answer?.status()).toBe(500);
        await page.waitForLoadState("networkidle"); // the browser has taken the page over
        await expect(page).toHaveTitle("Something went wrong · tagpin");
        await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Go to tagpin's home page" })).toBeVisible();
    } finally {
        failing.stop();
    }
});
