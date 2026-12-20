/**
 * @jest-environment node
 */
import * as z from "zod";
import type { Endpoint } from "./api";
import { ENDPOINTS } from "./api";
import { curl, endpointDoc, fields, openApi } from "./reference";

const find = (method: string, path: string) =>
    ENDPOINTS.find((endpoint) => endpoint.method === method && endpoint.path === path)!;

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
                'curl "https://tack.vercel.app/api/tack/tacks?query=testing+-later"',
                '  -H "token: $TACK_TOKEN"',
            ].join(" \\\n"),
        );
    });

    test("logging in: a body, and no token yet", () => {
        expect(curl(find("POST", "/api/token"))).toBe(
            [
                'curl -X POST "https://tack.vercel.app/api/token"',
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

    test("each has its own id, to link to", () => {
        const ids = ENDPOINTS.map((endpoint) => endpointDoc(endpoint).id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain("get-api-user-tack-id");
    });
});

describe("openApi()", () => {
    const { paths, info } = openApi(ENDPOINTS, "abc1234");
    const operation = (path: string, method: string) => paths[path][method] as any;

    test("has every endpoint, under its path and method", () => {
        const listed = Object.entries(paths).flatMap(([path, methods]) =>
            Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
        );
        const documented = ENDPOINTS.map(({ method, path }: Endpoint) => `${method} ${path}`);
        expect(listed.sort()).toEqual(documented.sort());
        expect(info.version).toBe("abc1234");
    });

    test("says what takes a token, parameters, and each answer", () => {
        const edit = operation("/api/user/tack/{id}", "patch");
        expect(edit.security).toEqual([{ token: [] }]);
        expect(edit.parameters).toMatchObject([{ name: "id", in: "path", required: true }]);
        expect(Object.keys(edit.responses)).toEqual(["200", "400", "401"]);

        const login = operation("/api/token", "post");
        expect(login.security).toEqual([]);
        expect(Object.keys(login.responses)).toEqual(["200", "400"]);

        const search = operation("/api/tack/tacks", "get");
        expect(search.parameters).toMatchObject([{ name: "query", in: "query", required: false }]);
        expect(search.requestBody).toBeUndefined();
    });

    test("doesn't promise there will never be another field", () => {
        expect(JSON.stringify(paths)).not.toContain("additionalProperties");
    });
});
