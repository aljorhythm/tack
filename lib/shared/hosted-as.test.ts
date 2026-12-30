import { hostedAs } from "./hosted-as";

describe("hostedAs()", () => {
    test("Railway's production environment is prod", () => {
        expect(hostedAs({ RAILWAY_ENVIRONMENT_NAME: "production" })).toBe("production");
    });

    test("any other environment on Railway is a preview, whatever settings it has", () => {
        expect(hostedAs({ RAILWAY_ENVIRONMENT_NAME: "tack-pr-262" })).toBe("preview");
    });

    test("anywhere else is local, as this test is", () => {
        expect(hostedAs({})).toBe("local");
        expect(hostedAs()).toBe("local");
    });
});
