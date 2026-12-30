import { test, expect } from "@playwright/test";
import * as z from "zod";
import { jsonOf } from "../test-helpers/json";

const HEALTH = z.object({
    mongodb: z.string(),
    sha: z.string(),
    version: z.object({ sha: z.string(), builtAt: z.string() }),
});

test("health shows mongodb and the running version", async ({ request }) => {
    const response = await request.get(`/api/health`);
    expect(response.ok()).toBeTruthy();
    const body = await jsonOf(response, HEALTH);
    expect(body.mongodb).toBe("OK");
    expect(body.version.sha).toMatch(/^([0-9a-f]{40}|dev)$/);
    // at the top too, where main.yml looks for the commit prod runs (scripts/change-scope.mts)
    expect(body.sha).toBe(body.version.sha);
    expect(new Date(body.version.builtAt).getTime()).not.toBeNaN();
});
