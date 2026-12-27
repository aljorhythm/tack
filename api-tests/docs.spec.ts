import type { APIResponse } from "@playwright/test";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { ENDPOINTS, needsToken, unauthorized } from "../lib/docs/api";
import { SCOPES } from "../lib/identity/api-key";
import type { Scope } from "../lib/identity/api-key";
import { CHANGED, CREATE_RESPONSE } from "../lib/app/types";
import { jsonOf } from "../test-helpers/json";
import { NEW_API_KEY } from "../lib/identity/api-key";
import { signUp } from "../test-helpers/api-user";
import { invalidUrl } from "../test-helpers/tacks";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

const endpointFor = (method: string, path: string) =>
    present(ENDPOINTS.find((endpoint) => endpoint.method === method && endpoint.path === path));

test("every documented endpoint takes and answers what its docs say", async ({ request }) => {
    const { email, password, token } = await signUp(request);
    const called = new Set<string>();

    async function call(
        method: string,
        path: string,
        {
            id = "",
            data,
            query,
            as = token,
        }: { id?: string; data?: unknown; query?: string; as?: string } = {},
    ): Promise<{ response: APIResponse; body: unknown }> {
        const endpoint = endpointFor(method, path);
        const { body, answer, refusal } = endpoint;
        const response = await request.fetch(path.replace("{id}", id), {
            method,
            headers: needsToken(endpoint) ? { token: as } : {},
            data,
            ...(query === undefined ? {} : { params: { query } }),
        });
        const refused = response.status() === refusal?.status;
        const status = answer.status ?? 200;
        expect(response.status(), `${method} ${path}`).toEqual(
            refused ? present(refusal).status : status,
        );
        const json: unknown = status === 204 && !refused ? null : await response.json();
        const answered = (refused ? present(refusal) : answer).schema.parse(json);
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

    const made = NEW_API_KEY.parse(
        (await call("POST", "/api/user/keys", { data: { name: "docs", scopes: ["tacks:read"] } }))
            .body,
    );
    expect((await call("GET", "/api/user/keys")).body).toHaveLength(1);
    await call("POST", "/api/key-tokens", { as: made.key });
    await call("DELETE", "/api/user/keys/{id}", { id: made.id });

    // refused
    const noName = { name: " ", scopes: ["tacks:read"] };
    expect((await call("POST", "/api/user/keys", { data: noName })).response.status()).toEqual(400);
    const gone = await call("DELETE", "/api/user/keys/{id}", { id: made.id });
    expect(gone.response.status()).toEqual(404);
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
    for (const endpoint of ENDPOINTS) {
        const refusal = unauthorized(endpoint);
        if (refusal) {
            const { method, path } = endpoint;
            const url = path.replace("{id}", "000000000000000000000000");
            const response = await request.fetch(url, { method, data: {} });
            expect(response.status(), `${method} ${path}`).toEqual(refusal.status);
            expect(await response.json(), `${method} ${path}`).toEqual(refusal.example);
        }
    }
});

test("each endpoint needs the scope its docs say: a key without it gets 403, with it no 403", async ({
    request,
}) => {
    const { token } = await signUp(request);
    async function keyWith(scopes: Scope[]) {
        const response = await request.post("/api/user/keys", {
            headers: { token },
            data: { name: "scopes", scopes },
        });
        return NEW_API_KEY.parse(await response.json());
    }
    for (const { method, path, needs } of ENDPOINTS) {
        if (needs === null || needs === "key") {
            continue;
        }
        const url = path.replace("{id}", "000000000000000000000000");
        const without = await keyWith(SCOPES.filter((scope) => scope !== needs));
        const refused = await request.fetch(url, {
            method,
            headers: { token: without.key },
            data: {},
        });
        expect.soft(refused.status(), `${method} ${path} without ${needs}`).toEqual(403);
        expect.soft(await refused.json()).toEqual(refusal(`this key can't ${needs}`));

        const withIt = await keyWith([needs]);
        const allowed = await request.fetch(url, {
            method,
            headers: { token: withIt.key },
            data: {},
        });
        expect.soft(allowed.status(), `${method} ${path} with ${needs}`).not.toEqual(403);
        expect.soft(allowed.status(), `${method} ${path} with ${needs}`).not.toEqual(401);
        // an account has at most 20 keys
        for (const { id } of [without, withIt]) {
            await request.delete(`/api/user/keys/${id}`, { headers: { token } });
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
