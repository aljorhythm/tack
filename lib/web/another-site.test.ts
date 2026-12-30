/**
 * @jest-environment node
 */
import { fromAnotherSite } from "./another-site";

describe("fromAnotherSite()", () => {
    test("a request whose Origin is another host is from another site", () => {
        expect(
            fromAnotherSite({
                host: "tack-production.up.railway.app",
                origin: "https://evil.example",
            }),
        ).toBe(true);
        expect(fromAnotherSite({ host: "localhost:3100", origin: "http://localhost:3000" })).toBe(
            true,
        );
    });

    test("an Origin that isn't a url, or is 'null' (a sandboxed page), is from another site", () => {
        expect(fromAnotherSite({ host: "tack-production.up.railway.app", origin: "null" })).toBe(
            true,
        );
    });

    test("from tack's own pages: the Origin is the host the request came to", () => {
        expect(
            fromAnotherSite({
                host: "tack-production.up.railway.app",
                origin: "https://tack-production.up.railway.app",
            }),
        ).toBe(false);
    });

    test("no Origin: a script or an agent, not a page on another site", () => {
        expect(fromAnotherSite({ host: "tack-production.up.railway.app" })).toBe(false);
    });
});
