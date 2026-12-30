/**
 * @jest-environment node
 */
import { loginLinkUrl, requestOrigin } from "./login-link";

describe("requestOrigin()", () => {
    test("the Host header, over http locally", () => {
        expect(requestOrigin({ host: "localhost:3100" })).toBe("http://localhost:3100");
    });

    test("behind a proxy (Railway), the forwarded host and protocol", () => {
        expect(
            requestOrigin({
                host: "internal:3000",
                "x-forwarded-host": "tack-abc.vercel.app",
                "x-forwarded-proto": "https",
            }),
        ).toBe("https://tack-abc.vercel.app");
    });

    test("a list of forwarded values uses the first", () => {
        expect(
            requestOrigin({
                host: "internal",
                "x-forwarded-host": "a.example, b.example",
                "x-forwarded-proto": "https,http",
            }),
        ).toBe("https://a.example");
    });

    test("a header sent twice uses its first value", () => {
        expect(
            requestOrigin({ "x-forwarded-host": ["a.example", "b.example"], host: "internal" }),
        ).toBe("http://a.example");
    });

    test("no host at all, or an empty one, is localhost", () => {
        expect(requestOrigin({})).toBe("http://localhost");
        expect(requestOrigin({ host: "", "x-forwarded-host": " " })).toBe("http://localhost");
    });
});

test("loginLinkUrl() puts the code in /login/link's query", () => {
    expect(loginLinkUrl("http://localhost:3100", "a-b_c")).toBe(
        "http://localhost:3100/login/link?code=a-b_c",
    );
});
