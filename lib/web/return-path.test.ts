import { authorizePath, returnPath, withNext } from "./return-path";

const app = "/oauth/authorize?client_id=a&state=s";

test("signing in leads back to connecting an app, and otherwise home", () => {
    expect(returnPath(app)).toBe(app);
    for (const next of [
        undefined,
        "",
        ["/oauth/authorize?a", "b"],
        "/settings",
        "/oauth/authorize",
        "//evil.example/oauth/authorize?",
        "https://evil.example/oauth/authorize?",
    ]) {
        expect(returnPath(next)).toBe("/");
    }
});

test("the pages on the way keep it", () => {
    expect(withNext("/login", app)).toBe(`/login?next=${encodeURIComponent(app)}`);
    expect(withNext("/login", "https://evil.example/")).toBe("/login");
});

test("what the app asked, in an address Better Auth takes: no *, and nothing sent twice", () => {
    expect(authorizePath({ state: "a*b c", scope: undefined, x: ["1", "2"] })).toBe(
        "/oauth/authorize?state=a%2Ab+c",
    );
});
