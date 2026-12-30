import { test, expect } from "@playwright/test";
import { signUp } from "../test-helpers/api-user";
import { PUBLIC_URL } from "../lib/shared/public-url";

// Whoever gets an API call wrong, a script or an agent, is told where to read how it's done.
const docs = `${PUBLIC_URL}/docs`;

test("a refused API request says what's wrong and where the docs are", async ({ request }) => {
    const { email, token } = await signUp(request);
    const headers = { token };
    const loggedOut = await request.fetch("/api/user", { headers: { token: "not-a-token" } });
    const refused = [
        { answer: loggedOut, status: 401, error: "not logged in" },
        {
            answer: await request.post("/api/tack", { headers, data: { inputString: "" } }),
            status: 400,
            error: "inputString: start with a url",
        },
        {
            answer: await request.patch("/api/user/tags", {
                headers,
                data: { from: "a", to: "b c" },
            }),
            status: 400,
            error: "a tag is one word, without spaces",
        },
        {
            answer: await request.post("/api/token", { data: { email, password: "wrong" } }),
            status: 400,
            error: "Login unsuccessful",
        },
        {
            answer: await request.delete("/api/user/keys/000000000000000000000000", { headers }),
            status: 404,
            error: "no such key",
        },
        {
            answer: await request.put("/api/tack", { headers, data: {} }),
            status: 404,
            error: "no such endpoint: PUT /api/tack",
        },
        {
            answer: await request.get("/api/v1/tacks?query=a", { headers }),
            status: 404,
            error: "no such endpoint: GET /api/v1/tacks",
        },
    ];
    for (const { answer, status, error } of refused) {
        expect.soft(answer.status(), error).toBe(status);
        expect.soft(await answer.text(), error).toBe(JSON.stringify({ error, docs }));
    }
});
