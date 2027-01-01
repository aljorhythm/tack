import { adminEmail } from "./admin";

describe("adminEmail()", () => {
    test("is the setting, as emails are stored: lowercase", () => {
        expect(adminEmail({ ADMIN_EMAIL: " Owner@Example.com\n" })).toBe("owner@example.com");
    });

    test("without the setting there's no admin", () => {
        expect(adminEmail({})).toBeNull();
        expect(adminEmail({ ADMIN_EMAIL: " " })).toBeNull();
        expect(adminEmail()).toBeNull();
    });
});
