// tagpin's part of tagpin-screenshot: every picture is taken logged in as the demo user, on a local app only.
// The pictures themselves are the gather-evidence skill's scripts/screenshot.mts, which calls this before
// any page opens (its --setup).
import type { BrowserContext } from "playwright";
import { DEMO, assertLocal, login } from "./demo.mjs";

export async function context(context: BrowserContext, { url }: { url: string }): Promise<void> {
    assertLocal(url);
    await login(url); // makes the demo user if it isn't there yet
    // logging in through the context sets its session cookie (HttpOnly)
    await context.request.post(new URL("/api/token", url).href, {
        data: { email: DEMO.email, password: DEMO.password },
    });
}
