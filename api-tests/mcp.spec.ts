import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { NEW_API_KEY } from "../lib/identity/api-key";
import { CREATE_RESPONSE } from "../lib/app/types";
import { TACK_JSON } from "../lib/tacks/tack";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { testSites } from "../test-helpers/test-sites";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

// tack as tools for an agent: the official MCP client, with an API key, against /api/mcp.

async function newKey(request: APIRequestContext, token: string, scopes: string[]) {
    const response = await request.post("/api/user/keys", {
        headers: { token },
        data: { name: "an agent", scopes },
    });
    return (await jsonOf(response, NEW_API_KEY)).key;
}

// "auto" speaks the 2026-07-28 protocol; "legacy" the one before it, which many clients still do
async function connect(host: string, key: string, mode: "auto" | "legacy" = "auto") {
    const client = new Client(
        { name: "tack's tests", version: "1" },
        { versionNegotiation: { mode } },
    );
    await client.connect(
        new StreamableHTTPClientTransport(new URL("/api/mcp", host), {
            requestInit: { headers: { Authorization: `Bearer ${key}` } },
        }),
    );
    return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
    const { content, isError } = await client.callTool({ name, arguments: args });
    const text = content.map((part) => (part.type === "text" ? part.text : "")).join("\n");
    return { text, isError: isError ?? false };
}

for (const mode of ["auto", "legacy"] as const) {
    test(`an agent with a read key finds a tack and reads its page (${mode} protocol)`, async ({
        request,
        baseURL,
    }) => {
        const host = present(baseURL);
        const { token } = await signUp(request);
        const [site] = testSites;
        const { id } = await jsonOf(
            await createTack(request, { inputString: `${site.url} reading` }, token),
            CREATE_RESPONSE,
        );
        await createTack(request, { inputString: `${invalidUrl()} later` }, token);
        const client = await connect(host, await newKey(request, token, ["tacks:read"]), mode);

        const { tools } = await client.listTools();
        expect(tools.map(({ name }) => name).sort()).toEqual([
            "list_tags",
            "read_tack",
            "search_tacks",
        ]);
        for (const { annotations } of tools) {
            expect(annotations?.readOnlyHint).toBe(true);
        }

        const found = await call(client, "search_tacks", { query: "reading" });
        expect(found.text).toContain(id);
        expect(found.text).toContain(site.url);
        expect(found.text).not.toContain(".invalid");

        expect((await call(client, "read_tack", { id })).text).toContain(site.text);
        expect((await call(client, "list_tags")).text).toContain("reading (1)");
        await client.close();
    });
}

test("an agent sees only its owner's tacks", async ({ request, baseURL }) => {
    const owner = await signUp(request);
    const { id } = await jsonOf(
        await createTack(request, { inputString: `${invalidUrl()} mine` }, owner.token),
        CREATE_RESPONSE,
    );
    const other = await signUp(request);
    const client = await connect(
        present(baseURL),
        await newKey(request, other.token, ["tacks:read"]),
    );

    expect((await call(client, "search_tacks")).text).not.toContain(id);
    const read = await call(client, "read_tack", { id });
    expect(read.isError).toBe(true);
    expect(read.text).toContain("none of your tacks has the id");
    await client.close();
});

test("an agent with a write key saves a link and changes its tags", async ({
    request,
    baseURL,
}) => {
    const { token } = await signUp(request);
    const key = await newKey(request, token, ["tacks:read", "tacks:write"]);
    const client = await connect(present(baseURL), key);
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual([
        "edit_tags",
        "list_tags",
        "read_tack",
        "save_link",
        "search_tacks",
    ]);

    const [site] = testSites;
    const saved = await call(client, "save_link", { url: site.url, tags: ["Reading", "#later"] });
    expect(saved.isError).toBe(false);
    const id = present(saved.text.match(/id: ([0-9a-f]{24})/))[1];
    const found = await call(client, "search_tacks", { query: "reading" });
    expect(found.text).toContain(id);
    expect(found.text).toContain("tags: reading later");

    // a retry saves nothing twice
    const again = await call(client, "save_link", { url: site.url, tags: ["reading", "testing"] });
    expect(again.text).toContain(id);
    expect(again.text).toContain("Added to its tags: testing");
    expect((await call(client, "search_tacks")).text).toContain("1 found");

    expect((await call(client, "edit_tags", { id, tags: ["done"] })).isError).toBe(false);
    expect((await call(client, "list_tags")).text).toBe("done (1)");
    await client.close();
});

test("a key that only writes gets only the tools that write, for its owner's tacks", async ({
    request,
    baseURL,
}) => {
    const owner = await signUp(request);
    const { id } = await jsonOf(
        await createTack(request, { inputString: `${invalidUrl()} mine` }, owner.token),
        CREATE_RESPONSE,
    );
    const other = await signUp(request);
    const client = await connect(
        present(baseURL),
        await newKey(request, other.token, ["tacks:write"]),
    );

    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual(["edit_tags", "save_link"]);
    const edit = await call(client, "edit_tags", { id, tags: ["theirs"] });
    expect(edit.isError).toBe(true);
    expect(edit.text).toContain("none of your tacks has the id");
    await client.close();

    const mine = await request.get(`/api/user/tack/${id}`, { headers: { token: owner.token } });
    expect((await jsonOf(mine, TACK_JSON)).tags).toEqual(["mine"]);
});

test("no key gets 401, and a key that can't read or write tacks 403", async ({ request }) => {
    const data = { jsonrpc: "2.0", id: 1, method: "tools/list" };
    expect((await request.post("/api/mcp", { data })).status()).toBe(401);

    const { token } = await signUp(request);
    const keysOnly = await newKey(request, token, ["keys:read"]);
    const refused = await request.post("/api/mcp", { data, headers: { token: keysOnly } });
    expect(refused.status()).toBe(403);
    expect(await refused.json()).toEqual(refusal("this key can't tacks:read or tacks:write"));
});
