/**
 * @jest-environment node
 */
import { devLoginEnabled } from "./demo-login";

describe("devLoginEnabled()", () => {
    test("on only when with-dev-db started its own local database", () => {
        expect(devLoginEnabled({ TACK_DEV_LOGIN: "1" })).toBe(true);
    });

    test("off otherwise, and never on Vercel", () => {
        expect(devLoginEnabled({})).toBe(false);
        expect(devLoginEnabled({ TACK_DEV_LOGIN: "0" })).toBe(false);
        expect(devLoginEnabled({ TACK_DEV_LOGIN: "1", VERCEL: "1" })).toBe(false);
    });
});

export {};
