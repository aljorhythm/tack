import { createHash } from "crypto";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { jsonOf } from "../test-helpers/json";
import { present } from "../test-helpers/present";

const INDEX = "/.well-known/agent-skills/index.json";

const DISCOVERY = z.object({
    skills: z.array(z.object({ name: z.string(), url: z.string(), digest: z.string() })),
});

test("an agent finds tack's skill at the standard address, and it's the one the index promises", async ({
    request,
}) => {
    const index = await request.get(INDEX);
    expect(index.status()).toBe(200);
    expect(index.headers()["access-control-allow-origin"]).toBe("*");
    const { skills } = await jsonOf(index, DISCOVERY);
    expect(skills.map(({ name }) => name)).toEqual(["tagpin"]);

    const { url, digest } = present(skills[0]);
    const skill = await request.get(url);
    expect(skill.status()).toBe(200);
    expect(skill.headers()["content-type"]).toBe("text/markdown; charset=utf-8");
    expect(skill.headers()["access-control-allow-origin"]).toBe("*");
    const sha256 = createHash("sha256")
        .update(await skill.body())
        .digest("hex");
    expect(digest).toBe(`sha256:${sha256}`);
});

test("the skill's address before the rename still answers it", async ({ request }) => {
    const now = await request.get("/.well-known/agent-skills/tagpin/SKILL.md");
    expect(now.status()).toBe(200);
    for (const old of ["/.well-known/agent-skills/tack/SKILL.md", "/api/skill/tack"]) {
        const response = await request.get(old);
        expect(response.status()).toBe(200);
        expect(await response.text()).toBe(await now.text());
    }
});

test("another skill's address is a 404", async ({ request }) => {
    const response = await request.get("/.well-known/agent-skills/other/SKILL.md");
    expect(response.status()).toBe(404);
});
