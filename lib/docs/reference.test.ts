/**
 * @jest-environment node
 */
import * as z from "zod";
import type { Endpoint } from "./api";
import { API_URL, ENDPOINTS } from "./api";
import { curl, endpointDoc, fields, openApi } from "./reference";
import { refusal } from "../shared/error-message";
import { present } from "../../test-helpers/present";

const find = (method: string, path: string) =>
    present(ENDPOINTS.find((endpoint) => endpoint.method === method && endpoint.path === path));

describe("fields()", () => {
    test("an object's fields, with their types", () => {
        const schema = z.strictObject({
            name: z.string().describe("its name"),
            tags: z.array(z.string()),
            title: z.string().nullable(),
            version: z.literal(1),
            count: z.number().int().optional(),
        });
        expect(fields(schema)).toEqual([
            { name: "name", type: "string", optional: false, description: "its name" },
            { name: "tags", type: "list of string", optional: false, description: "" },
            { name: "title", type: "string or null", optional: false, description: "" },
            { name: "version", type: "1", optional: false, description: "" },
            { name: "count", type: "integer", optional: true, description: "" },
        ]);
    });

    test("the fields of the objects in a list, and none for a plain value", () => {
        expect(fields(z.array(z.strictObject({ tag: z.string() }))).map((f) => f.name)).toEqual([
            "tag",
        ]);
        expect(fields(z.boolean())).toEqual([]);
    });
});

describe("curl()", () => {
    test("a search: the query in the url, and the token", () => {
        expect(curl(find("GET", "/api/tack/tacks"))).toBe(
            [
                `curl "${API_URL}/api/tack/tacks?query=testing+-later"`,
                '  -H "token: $TACK_TOKEN"',
            ].join(" \\\n"),
        );
    });

    test("logging in: a body, and no token yet", () => {
        expect(curl(find("POST", "/api/token"))).toBe(
            [
                `curl -X POST "${API_URL}/api/token"`,
                '  -H "content-type: application/json"',
                `  -d '{"email":"you@example.com","password":"your password"}'`,
            ].join(" \\\n"),
        );
    });
});

describe("endpointDoc()", () => {
    test("what it takes, answers and refuses", () => {
        const doc = endpointDoc(find("PATCH", "/api/user/tags"));
        expect(doc.request.map(({ name }) => name)).toEqual(["from", "to"]);
        expect(doc.answer.fields.map(({ name }) => name)).toEqual(["to", "tacks"]);
        expect(doc.refusal).toMatchObject({ status: 400 });
        expect(endpointDoc(find("GET", "/api/user")).refusal).toBeNull();
        expect(endpointDoc(find("GET", "/api/tack/tacks")).request).toMatchObject([
            { name: "query", optional: true },
        ]);
    });

    test("what it needs: a scope, an API key itself, or nothing; and an answer with no body", () => {
        expect(endpointDoc(find("DELETE", "/api/user/tack/{id}")).needs).toBe("tacks:delete");
        expect(endpointDoc(find("POST", "/api/key-tokens")).needs).toBe("key");
        expect(endpointDoc(find("POST", "/api/token")).needs).toBeNull();
        expect(endpointDoc(find("POST", "/api/user/keys")).answer.status).toBe(201);
        expect(endpointDoc(find("DELETE", "/api/user/keys/{id}")).answer).toEqual({
            status: 204,
            fields: [],
            example: "",
        });
    });

    test("each has its own id, to link to", () => {
        const ids = ENDPOINTS.map((endpoint) => endpointDoc(endpoint).id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain("get-api-user-tack-id");
    });
});

describe("openApi()", () => {
    const { paths, info } = openApi(ENDPOINTS, "abc1234");
    const operation = (path: string, method: string) => present(paths[path]?.[method]);

    test("has every endpoint, under its path and method", () => {
        const listed = Object.entries(paths).flatMap(([path, methods]) =>
            Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
        );
        const documented = ENDPOINTS.map(({ method, path }: Endpoint) => `${method} ${path}`);
        expect(listed.sort()).toEqual(documented.sort());
        expect(info.version).toBe("abc1234");
    });

    test("says the scope each takes, parameters, and each answer", () => {
        const edit = operation("/api/user/tack/{id}", "patch");
        expect(edit.security).toEqual([{ token: ["tacks:write"] }, { bearer: ["tacks:write"] }]);
        expect(edit.parameters).toMatchObject([{ name: "id", in: "path", required: true }]);
        expect(Object.keys(edit.responses)).toEqual(["200", "400", "401", "403"]);
        expect(edit.responses["403"]).toMatchObject({
            content: { "application/json": { example: refusal("this key can't tacks:write") } },
        });

        const exchange = operation("/api/key-tokens", "post");
        expect(exchange.security).toEqual([{ token: [] }, { bearer: [] }]);
        expect(Object.keys(exchange.responses)).toEqual(["200", "401"]);
        expect(exchange.responses["401"]).toMatchObject({
            content: { "application/json": { example: refusal("send an API key") } },
        });

        const made = operation("/api/user/keys", "post");
        expect(Object.keys(made.responses)).toEqual(["201", "400", "401", "403"]);
        const revoked = operation("/api/user/keys/{id}", "delete");
        expect(Object.keys(revoked.responses)).toEqual(["204", "401", "403", "404"]);
        expect(revoked.responses["204"]).not.toHaveProperty("content");

        const login = operation("/api/token", "post");
        expect(login.security).toEqual([]);
        expect(Object.keys(login.responses)).toEqual(["200", "400"]);

        const search = operation("/api/tack/tacks", "get");
        expect(search.parameters).toMatchObject([{ name: "query", in: "query", required: false }]);
        expect(search.requestBody).toBeUndefined();
    });

    test("a key, a token from one, or a token from logging in: in the token header or as a bearer", () => {
        const { info, components } = openApi(ENDPOINTS, "abc1234");
        expect(info.title).toBe("tagpin");
        const { securitySchemes } = components;
        expect(securitySchemes.token).toMatchObject({
            type: "apiKey",
            in: "header",
            name: "token",
        });
        expect(securitySchemes.bearer).toMatchObject({ type: "http", scheme: "bearer" });
    });

    test("doesn't promise there will never be another field", () => {
        expect(JSON.stringify(paths)).not.toContain("additionalProperties");
    });
});
