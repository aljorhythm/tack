import type { APIRequestContext } from "@playwright/test";
import { expect } from "@playwright/test";
import { googlePerson, signInWithGoogle } from "./google";

// The admin of a local test server: scripts/with-dev-db.mjs gives it this ADMIN_EMAIL. One account for
// every test that needs it, so always the same Google account.
const ADMIN = { ...googlePerson("admin@example.com"), sub: "100000000000000000001" };

export async function signInAsAdmin(request: APIRequestContext): Promise<void> {
    // two tests can make the account at the same moment: the one that loses signs in to it
    await expect(async () => {
        if ((await signInWithGoogle(request, ADMIN)) === "/login/username") {
            await request.post("/api/user/username", { data: { username: "admin" } });
        }
        expect((await request.get("/api/user")).status()).toBe(200);
    }).toPass({ timeout: 10000 });
}
