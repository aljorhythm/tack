import type { APIResponse } from "@playwright/test";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { ENDPOINTS, NOT_LOGGED_IN } from "../lib/docs/api";
import { CHANGED, CREATE_RESPONSE } from "../lib/app/types";
import { jsonOf } from "../test-helpers/json";
import { signUp } from "../test-helpers/api-user";
import { invalidUrl } from "../test-helpers/tacks";

const endpointFor = (method: string, path: string) =>
    ENDPOINTS.find((endpoint) => endpoint.method === method && endpoint.path === path)!;

test("every documented endpoint takes and answers what its docs say", async ({ request }) => {
    const { email, password, token } = await signUp(request);
    const called = new Set<string>();

    async function call(
        method: string,
        path: string,
        { id = "", data, query }: { id?: string; data?: unknown; query?: string } = {},
    ): Promise<{ response: APIResponse; body: unknown }> {
        const { needsToken, body, answer, refusal } = endpointFor(method, path);
        const response = await request.fetch(path.replace("{id}", id), {
            method,
            headers: needsToken ? { token } : {},
            data,
            params: query === undefined ? undefined : { query },
        });
        const refused = response.status() === refusal?.status;
        expect(refused ? 200 : response.status(), `${method} ${path}`).toEqual(200);
        const answered = (refused ? refusal! : answer).schema.parse(await response.json());
        if (!refused) {
            body?.schema.parse(data);
            called.add(`${method} ${path}`);
        }
        return { response, body: answered };
    }

    await call("POST", "/api/token", { data: { email, password } });
    await call("GET", "/api/user");
    const inputString = `${invalidUrl()} testing tdd`;
    const { id } = CREATE_RESPONSE.parse(
        (await call("POST", "/api/tack", { data: { inputString } })).body,
    );
    const again = await call("POST", "/api/tack", { data: { inputString: `${inputString} new` } });
    expect(again.body).toEqual({ id, alreadySaved: { addedTags: ["new"] } });
    expect((await call("GET", "/api/tack/tacks")).body).toHaveLength(1);
    const found = await call("GET", "/api/tack/tacks", { query: "(testing | react) -later" });
    expect(found.body).toHaveLength(1);
    expect((await call("GET", "/api/tack/tacks", { query: "-testing" })).body).toEqual([]);
    await call("GET", "/api/user/tack/{id}", { id });
    await call("GET", "/api/tack/{id}/text", { id });
    const tagsString = "testing tdd";
    const edited = await call("PATCH", "/api/user/tack/{id}", { id, data: { tagsString } });
    expect(CHANGED.parse(edited.body)).toBe(true);
    await call("GET", "/api/user/tags");
    await call("PATCH", "/api/user/tags", { data: { from: "tdd", to: "test-driven" } });
    const { body: download } = await call("GET", "/api/user/export");
    expect(CHANGED.parse((await call("DELETE", "/api/user/tack/{id}", { id })).body)).toBe(true);
    expect((await call("POST", "/api/user/import", { data: download })).body).toEqual({
        imported: 1,
        skipped: 0,
    });

    // refused
    const wrong = { email, password: `${password}wrong` };
    expect((await call("POST", "/api/token", { data: wrong })).response.status()).toEqual(400);
    const twoWords = { from: "testing", to: "two words" };
    expect((await call("PATCH", "/api/user/tags", { data: twoWords })).response.status()).toEqual(
        400,
    );
    expect((await call("POST", "/api/user/import", { data: {} })).response.status()).toEqual(400);

    expect([...called].sort()).toEqual(
        ENDPOINTS.map(({ method, path }) => `${method} ${path}`).sort(),
    );
});

test("without a token, the endpoints that need one say so", async ({ request }) => {
    for (const { method, path, needsToken } of ENDPOINTS) {
        if (needsToken) {
            const url = path.replace("{id}", "000000000000000000000000");
            const response = await request.fetch(url, { method, data: {} });
            expect(response.status(), `${method} ${path}`).toEqual(NOT_LOGGED_IN.status);
            NOT_LOGGED_IN.schema.parse(await response.json());
        }
    }
});

test("the OpenAPI document is served, for any website or tool", async ({ request }) => {
    const response = await request.get("/api/openapi");
    expect(response.headers()["access-control-allow-origin"]).toEqual("*");
    const { openapi, paths } = await jsonOf(
        response,
        z.object({ openapi: z.string(), paths: z.record(z.string(), z.unknown()) }),
    );
    expect(openapi).toEqual("3.1.0");
    expect(Object.keys(paths)).toContain("/api/tack");
});
