import { ownOrigin } from "./own-origin";

describe("ownOrigin()", () => {
    test("the host the request came to, over the protocol it was forwarded from", () => {
        expect(ownOrigin({ host: "localhost:3100" })).toBe("http://localhost:3100");
        expect(
            ownOrigin({ host: "tack-production.up.railway.app", "x-forwarded-proto": "https" }),
        ).toBe("https://tack-production.up.railway.app");
    });

    test("never a forwarded host: a client can send one, and name any address with it", () => {
        expect(
            ownOrigin({
                host: "tack-production.up.railway.app",
                "x-forwarded-host": "169.254.169.254",
            }),
        ).toBe("http://tack-production.up.railway.app");
    });

    test("no host: none, so no page counts as tack's own", () => {
        expect(ownOrigin({})).toBeUndefined();
    });
});
