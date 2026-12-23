import { test, expect } from "@playwright/test";
import { ENDPOINTS, needsToken } from "../lib/docs/api";
import { signUp } from "../test-helpers/api-user";

// A malformed request is a 400 that says what's wrong, on every documented endpoint.
const loggedIn = ENDPOINTS.filter(needsToken);
const someId = "000000000000000000000000";

test("a body that isn't what the endpoint takes is refused", async ({ request }) => {
    const { token } = await signUp(request);
    for (const { method, path } of loggedIn.filter(({ body }) => body)) {
        for (const data of [{}, [], "not json"]) {
            const response = await request.fetch(path.replace("{id}", someId), {
                method,
                headers: { token },
                data,
            });
            const call = `${method} ${path} ${JSON.stringify(data)}`;
            expect.soft(response.status(), call).toBe(400);
            expect.soft(await response.text(), call).toMatch(/^\{"error":".+"\}$/);
        }
    }
});

test("an id that can't be a tack's is refused", async ({ request }) => {
    const { token } = await signUp(request);
    const tackIds = loggedIn.filter(({ path }) => path.includes("tack/{id}"));
    for (const { method, path, body } of tackIds) {
        const response = await request.fetch(path.replace("{id}", "not-an-id"), {
            method,
            headers: { token },
            data: body?.example,
        });
        expect.soft(response.status(), `${method} ${path}`).toBe(400);
        expect.soft(await response.text()).toContain(`"error":"id: `);
    }
});

test("a tack needs a url: nothing, or a space before it, is refused and not saved", async ({
    request,
}) => {
    const { token } = await signUp(request);
    for (const inputString of ["", " ", " https://example.invalid/ tag"]) {
        const response = await request.post("/api/tack", {
            headers: { token },
            data: { inputString },
        });
        expect.soft(response.status(), JSON.stringify(inputString)).toBe(400);
    }
    const tacks = await request.get("/api/tack/tacks", { headers: { token } });
    expect(await tacks.json()).toEqual([]);
});
