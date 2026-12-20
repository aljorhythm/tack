/**
 * @jest-environment node
 */
import { readdirSync } from "fs";
import { ENDPOINTS, NOT_DOCUMENTED, NOT_LOGGED_IN, TACK_INPUT, TACK_PATH, TAGS_INPUT } from "./api";

// pages/api/user/tack/[id].ts answers /api/user/tack/{id}
const served = readdirSync("pages/api", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => `/api/${file.replace(/\.ts$/, "").replace(/(^|\/)index$/, "")}`)
    .map((path) => path.replaceAll("[", "{").replaceAll("]", "}"));

describe("the documented API", () => {
    test("every endpoint is documented, or left out on purpose (add a new one to lib/docs/api.ts)", () => {
        const known = new Set([...ENDPOINTS.map(({ path }) => path), ...NOT_DOCUMENTED]);
        expect([...known].sort()).toEqual([...served].sort());
    });

    test.each(ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint]))(
        "%s: its examples are what it says it takes and answers",
        (_, { body, answer, refusal }) => {
            for (const part of [body, answer, refusal, NOT_LOGGED_IN]) {
                part && expect(part.schema.parse(part.example)).toEqual(part.example);
            }
        },
    );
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
