/**
 * @jest-environment node
 */
import * as z from "zod";
import { checked } from "./checked";

const schema = z.object({ name: z.string("must be text") });

function response() {
    const json = jest.fn();
    return { json, status: jest.fn(() => ({ json })) };
}

describe("checked()", () => {
    test("what the schema describes, without fields it doesn't know", () => {
        const res = response();
        expect(checked(res as any, schema, { name: "a", other: 1 })).toEqual({ name: "a" });
        expect(res.status).not.toHaveBeenCalled();
    });

    test.each([
        [{}, "name: must be text"],
        [{ name: 1 }, "name: must be text"],
        ["name=a", "send a JSON object"],
        [[], "send a JSON object"],
        [undefined, "send a JSON object"],
    ])("%j is a 400 that says what's wrong", (value, error) => {
        const res = response();
        expect(checked(res as any, schema, value)).toBeNull();
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ error });
    });
});
