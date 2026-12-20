import { databaseName } from "./database-name";

describe("databaseName()", () => {
    test("a Vercel preview has its own database, so main's tests never write into prod's", () => {
        expect(databaseName("preview")).toBe("tack-preview");
    });

    test("prod, and a local server (no Vercel environment), use tack", () => {
        expect(databaseName("production")).toBe("tack");
        expect(databaseName(undefined)).toBe("tack");
    });
});
