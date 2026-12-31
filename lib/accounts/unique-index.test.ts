import { hasUniqueIndex } from "./unique-index";

describe("hasUniqueIndex", () => {
    const id = { name: "_id_", key: { _id: 1 } };

    test("a unique index on the field counts, whatever its name", () => {
        const betterAuths = { name: "users_email_uidx", key: { email: 1 }, unique: true };
        expect(hasUniqueIndex([id, betterAuths], "email")).toBe(true);
    });

    test("one that lets some accounts share the field doesn't", () => {
        const key = { email: 1 };
        const partial = { $type: "string" };
        expect(hasUniqueIndex([id], "email")).toBe(false);
        expect(hasUniqueIndex([{ key }], "email")).toBe(false);
        expect(hasUniqueIndex([{ key: { username: 1 }, unique: true }], "email")).toBe(false);
        expect(hasUniqueIndex([{ key: { email: 1, name: 1 }, unique: true }], "email")).toBe(false);
        expect(
            hasUniqueIndex(
                [{ key, unique: true, partialFilterExpression: { email: partial } }],
                "email",
            ),
        ).toBe(false);
        expect(hasUniqueIndex([{ key, unique: true, sparse: true }], "email")).toBe(false);
    });
});
