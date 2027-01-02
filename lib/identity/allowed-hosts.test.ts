import { allowedHosts } from "./allowed-hosts";

const local = ["localhost:*", "127.0.0.1:*"];
const railway = "tack-production.up.railway.app";

describe("the hosts people can sign in at", () => {
    test.each(["tagpin.app", railway])(
        "prod: the domain and Railway's address, when Railway names %s",
        (named) => {
            const env = { RAILWAY_ENVIRONMENT_NAME: "production", RAILWAY_PUBLIC_DOMAIN: named };
            expect(allowedHosts(env)).toEqual(["tagpin.app", railway, ...local]);
        },
    );

    test("a preview: only its own address, not prod's", () => {
        const env = { RAILWAY_ENVIRONMENT_NAME: "pr-1", RAILWAY_PUBLIC_DOMAIN: "pr-1.example" };
        expect(allowedHosts(env)).toEqual(["pr-1.example", ...local]);
    });

    test("here: a local server", () => {
        expect(allowedHosts({})).toEqual(local);
    });
});
