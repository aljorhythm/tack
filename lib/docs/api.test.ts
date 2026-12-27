/**
 * @jest-environment node
 */
import { readdirSync } from "fs";
import { sep } from "node:path";
import {
    ENDPOINTS,
    NOT_DOCUMENTED,
    NOT_LOGGED_IN,
    TACK_INPUT,
    TACK_PATH,
    TAGS_INPUT,
    forbidden,
    needsToken,
    unauthorized,
} from "./api";
import { refusal } from "../shared/error-message";

// pages/api/user/tack/[id].ts answers /api/user/tack/{id}
const served = readdirSync("pages/api", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => file.split(sep).join("/"))
    .map((file) => `/api/${file.replace(/\.ts$/, "").replace(/(^|\/)index$/, "")}`)
    .map((path) => path.replaceAll("[", "{").replaceAll("]", "}"));

describe("the documented API", () => {
    test("every endpoint is documented, or left out on purpose (add a new one to lib/docs/api.ts)", () => {
        const known = new Set([...ENDPOINTS.map(({ path }) => path), ...NOT_DOCUMENTED]);
        expect([...known].sort()).toEqual([...served].sort());
    });

    test.each(ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint]))(
        "%s: its examples are what it says it takes and answers",
        (_, endpoint) => {
            const { body, answer, refusal } = endpoint;
            for (const part of [
                body,
                answer,
                refusal,
                unauthorized(endpoint),
                forbidden(endpoint),
            ]) {
                part && expect(part.schema.parse(part.example)).toEqual(part.example);
            }
        },
    );
});

describe("what each endpoint needs", () => {
    const find = (method: string, path: string) =>
        ENDPOINTS.find((endpoint) => endpoint.method === method && endpoint.path === path)!;

    test("a scope: without a token 401, and a key without the scope 403", () => {
        const search = find("GET", "/api/tack/tacks");
        expect(needsToken(search)).toBe(true);
        expect(unauthorized(search)).toBe(NOT_LOGGED_IN);
        expect(forbidden(search)).toMatchObject({
            status: 403,
            example: refusal("this key can't tacks:read"),
        });
    });

    test("the exchange takes an API key itself: 401 otherwise, and never 403", () => {
        const exchange = find("POST", "/api/key-tokens");
        expect(needsToken(exchange)).toBe(true);
        expect(unauthorized(exchange)?.example).toEqual(refusal("send an API key"));
        expect(forbidden(exchange)).toBeNull();
    });

    test("logging in needs nothing", () => {
        const login = find("POST", "/api/token");
        expect(needsToken(login)).toBe(false);
        expect(unauthorized(login)).toBeNull();
        expect(forbidden(login)).toBeNull();
    });
});

describe("what requests are parsed with", () => {
    test("a tack input starts with a url", () => {
        expect(TACK_INPUT.parse({ inputString: "example.com #a" })).toEqual({
            inputString: "example.com #a",
        });
        for (const inputString of ["", " ", " https://example.com"]) {
            expect(() => TACK_INPUT.parse({ inputString })).toThrow("start with a url");
        }
        expect(() => TACK_INPUT.parse({})).toThrow("send a url, then its tags, as text");
    });

    test("a tack's id is a MongoDB one", () => {
        const id = "6762a1f0c2a4b9d1e8f70123";
        expect(TACK_PATH.parse({ id })).toEqual({ id });
        for (const id of ["", "abc", "6762a1f0c2a4b9d1e8f7012g"]) {
            expect(() => TACK_PATH.parse({ id })).toThrow(/24 letters and digits/);
        }
    });

    test("a tack's tags can all be taken off, but have to be sent", () => {
        expect(TAGS_INPUT.parse({ tagsString: "" })).toEqual({ tagsString: "" });
        expect(() => TAGS_INPUT.parse({})).toThrow("send all its tags, as text");
    });
});
