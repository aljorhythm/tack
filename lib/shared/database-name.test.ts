import { databaseName } from "./database-name";

describe("databaseName()", () => {
    test("a preview has its own database, so it never writes into prod's", () => {
        expect(databaseName("preview")).toBe("tack-preview");
    });

    test("prod, and a local server, use tack", () => {
        expect(databaseName("production")).toBe("tack");
        expect(databaseName("local")).toBe("tack");
    });
});
