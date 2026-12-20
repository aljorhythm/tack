/**
 * @jest-environment node
 */
import { readdirSync } from "fs";
import { ENDPOINTS, NOT_DOCUMENTED, NOT_LOGGED_IN } from "./api";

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
