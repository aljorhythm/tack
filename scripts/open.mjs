// Opens tack in your own browser, logged in as the demo user, with the app's own "Log in on another
// device" link: no dev-only sign-in in the app. Local apps and Vercel previews only, never prod.
//
//   node scripts/open.mjs [baseUrl] [path]      baseUrl defaults to http://localhost:${PORT:-3100}
//
// It prints the link (it works once, for 10 minutes) and opens it; click "Log in as @demo". Then go
// to `path` if you gave one.

import { spawn } from "node:child_process";
import { DEFAULT_BASE_URL, login } from "./demo.mjs";

const [baseArg = DEFAULT_BASE_URL, path = ""] = process.argv.slice(2);
const baseUrl = baseArg.replace(/\/+$/, "");
const { hostname } = new URL(baseUrl);
const local = ["localhost", "127.0.0.1"].includes(hostname);

const token = await login(baseUrl, { local });
const response = await fetch(`${baseUrl}/api/login-links`, { method: "POST", headers: { token } });
if (!response.ok) {
    throw new Error(`making a login link failed: ${response.status}`);
}
const { url, expiresAt } = await response.json();

console.log(`log in as demo (works once, until ${new Date(expiresAt).toLocaleTimeString()}):`);
console.log(`  ${url}`);
if (path) {
    console.log(`then open ${baseUrl}${path}`);
}

const opener = process.platform === "darwin" ? "open" : "xdg-open";
spawn(opener, [url], { stdio: "ignore", detached: true })
    .on("error", () => {})
    .unref();
