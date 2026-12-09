// The demo user for previews and PR screenshots. Local only: these credentials are public.
//
//   node scripts/demo.mjs seed [baseUrl]     sign up (or log in) as demo and import scripts/demo-tacks.json
//
// Seeding goes through the app's own import endpoint, which keeps titles and dates, never fetches the
// websites, and skips tacks the user already has, so running it again is safe.

import { readFile } from "node:fs/promises";

export const DEMO = { username: "demo", email: "demo@example.com", password: "DemoPass123" };
export const DEFAULT_BASE_URL = `http://localhost:${process.env.PORT || 3100}`;

export function assertLocal(baseUrl) {
    const { hostname } = new URL(baseUrl);
    if (!["localhost", "127.0.0.1"].includes(hostname)) {
        throw new Error(`refusing to use the demo user on ${hostname}: local apps only`);
    }
}

async function post(baseUrl, path, body, token) {
    const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { token } : {}) },
        body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json().catch(() => null) };
}

// A local app, or a Vercel preview; never prod (https://tack.vercel.app) or anything else.
export function assertNotProd(baseUrl) {
    const { hostname } = new URL(baseUrl);
    const preview = hostname.endsWith(".vercel.app") && hostname !== "tack.vercel.app";
    if (!["localhost", "127.0.0.1"].includes(hostname) && !preview) {
        throw new Error(`refusing to open ${hostname}: local apps and Vercel previews only`);
    }
}

// Returns a token for the demo user. Locally it signs up first if needed; on a preview it only
// logs in (never creates the account there: a preview's database may not be its own).
export async function login(baseUrl, { local = true } = {}) {
    if (local) {
        assertLocal(baseUrl);
    } else {
        assertNotProd(baseUrl);
    }
    let result = await post(baseUrl, "/api/token", { email: DEMO.email, password: DEMO.password });
    if (result.status !== 200 && !local) {
        throw new Error(`no demo user on ${baseUrl} (${result.status}): seed it there first`);
    }
    if (result.status !== 200) {
        const signup = await post(baseUrl, "/api/user", DEMO);
        if (signup.status !== 200) {
            throw new Error(`demo sign-up failed: ${JSON.stringify(signup.body)}`);
        }
        result = await post(baseUrl, "/api/token", { email: DEMO.email, password: DEMO.password });
    }
    if (result.status !== 200 || !result.body?.token) {
        throw new Error(`demo login failed: ${result.status}`);
    }
    return result.body.token;
}

export async function seed(baseUrl) {
    const token = await login(baseUrl);
    const archive = JSON.parse(
        await readFile(new URL("./demo-tacks.json", import.meta.url), "utf8"),
    );
    const result = await post(baseUrl, "/api/user/import", archive, token);
    if (result.status !== 200) {
        throw new Error(`demo import failed: ${result.status} ${JSON.stringify(result.body)}`);
    }
    return result.body;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const [command, baseUrl = DEFAULT_BASE_URL] = process.argv.slice(2);
    if (command !== "seed") {
        console.error("usage: node scripts/demo.mjs seed [baseUrl]");
        process.exit(2);
    }
    const { imported, skipped } = await seed(baseUrl);
    console.log(
        `demo user "${DEMO.username}" (password ${DEMO.password}) at ${baseUrl}: ` +
            `${imported} tacks imported, ${skipped} already there`,
    );
}
