import { expect, test } from "@playwright/test";
import * as z from "zod";
import { TACK_JSON } from "../lib/tacks/tack";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { importTackFrom } from "../test-helpers/tacks";
import sites from "../test-helpers/test-sites";

test("a tack without a title gets its page's title later, by itself", async ({ request }) => {
    const { token } = await signUp(request);
    const [site] = sites;
    // an import doesn't fetch titles, so it starts without one, as after a failed fetch
    await importTackFrom(request, { ...site, savedAt: new Date("2025-09-27") }, token);
    const title = async () => {
        const tacks = await request.get("/api/tack/tacks", { headers: { token } });
        return (await jsonOf(tacks, z.array(TACK_JSON))).map((tack) => tack.title);
    };
    await expect.poll(title, { timeout: 20000 }).toEqual([site.title]);
});
