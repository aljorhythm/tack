import { normaliseUrl, withoutTracking } from "./url";

describe("withoutTracking()", () => {
    test("a url without trackers stays byte-identical", () => {
        for (const url of [
            "https://example.com",
            "https://example.com/a?b=1&c=%20x#frag",
            "https://example.com/?q=utm",
            "example.com/page?id=7",
            "https://example.com/?a=1&&b=2",
        ]) {
            expect(withoutTracking(url)).toBe(url);
        }
    });

    test("removes utm_ parameters, keeping the others in order", () => {
        expect(
            withoutTracking(
                "https://example.com/post?utm_source=x&id=7&utm_medium=email&page=2&UTM_Campaign=y",
            ),
        ).toBe("https://example.com/post?id=7&page=2");
    });

    test("removes click ids and other well-known trackers", () => {
        for (const tracker of [
            "fbclid",
            "gclid",
            "dclid",
            "gbraid",
            "wbraid",
            "msclkid",
            "mc_cid",
            "mc_eid",
            "igshid",
            "yclid",
            "twclid",
            "ttclid",
            "_hsenc",
            "_hsmi",
            "mkt_tok",
        ]) {
            expect(withoutTracking(`https://example.com/?id=1&${tracker}=abc`)).toBe(
                "https://example.com/?id=1",
            );
        }
    });

    test("drops the ? when every parameter was a tracker, and keeps the fragment", () => {
        expect(withoutTracking("https://example.com/post?utm_source=x&fbclid=y#comments")).toBe(
            "https://example.com/post#comments",
        );
    });

    test("removes si only on YouTube and Spotify, where it's a share tracker", () => {
        expect(withoutTracking("https://youtu.be/abc?si=xyz&t=42")).toBe(
            "https://youtu.be/abc?t=42",
        );
        expect(withoutTracking("https://www.youtube.com/watch?v=abc&si=xyz")).toBe(
            "https://www.youtube.com/watch?v=abc",
        );
        expect(withoutTracking("https://open.spotify.com/track/1?si=xyz")).toBe(
            "https://open.spotify.com/track/1",
        );
        expect(withoutTracking("https://example.com/?si=xyz")).toBe("https://example.com/?si=xyz");
    });

    test("a fragment that looks like a query is left alone", () => {
        expect(withoutTracking("https://example.com/#/route?utm_source=x")).toBe(
            "https://example.com/#/route?utm_source=x",
        );
    });
});

describe("normaliseUrl()", () => {
    test("adds https:// when there is no scheme, with or without //", () => {
        expect(normaliseUrl("example.com")).toBe("https://example.com");
        expect(normaliseUrl("example.com/path")).toBe("https://example.com/path");
        expect(normaliseUrl("//example.com/path")).toBe("https://example.com/path");
        expect(normaliseUrl("www.example.com/")).toBe("https://www.example.com");
    });

    test("keeps http and lowercases the scheme and host, keeping path case", () => {
        expect(normaliseUrl("HTTP://Example.COM/Path")).toBe("http://example.com/Path");
        expect(normaliseUrl("HTTPS://WWW.Example.COM/")).toBe("https://www.example.com");
    });

    test("strips default ports, keeping other ports", () => {
        expect(normaliseUrl("https://example.com:443/a")).toBe("https://example.com/a");
        expect(normaliseUrl("http://example.com:80/a")).toBe("http://example.com/a");
        expect(normaliseUrl("https://example.com:8443/a")).toBe("https://example.com:8443/a");
        expect(normaliseUrl("http://example.com:443/a")).toBe("http://example.com:443/a");
    });

    test("strips trailing slashes from the root and paths, but not before a path", () => {
        expect(normaliseUrl("https://example.com/")).toBe("https://example.com");
        expect(normaliseUrl("https://example.com/a/b/")).toBe("https://example.com/a/b");
        expect(normaliseUrl("https://example.com//")).toBe("https://example.com");
        expect(normaliseUrl("https://example.com/a//")).toBe("https://example.com/a");
        expect(normaliseUrl("https://example.com/Path/Index/")).toBe(
            "https://example.com/Path/Index",
        );
    });

    test("strips a trailing slash before a query, and keeps other query parameters", () => {
        expect(normaliseUrl("https://example.com/?a=1&b=%20x")).toBe(
            "https://example.com?a=1&b=%20x",
        );
        expect(normaliseUrl("https://example.com/post/?id=7&page=2")).toBe(
            "https://example.com/post?id=7&page=2",
        );
        expect(normaliseUrl("https://example.com/post?utm_source=x&id=7&")).toBe(
            "https://example.com/post?id=7&",
        );
    });

    test("removes tracking parameters, including on a scheme-less url", () => {
        expect(
            normaliseUrl("Example.COM/post/?utm_source=x&id=7&utm_medium=email&fbclid=y&page=2"),
        ).toBe("https://example.com/post?id=7&page=2");
        expect(normaliseUrl("example.com/?utm_campaign=x")).toBe("https://example.com");
        expect(normaliseUrl("youtu.be/abc?si=xyz&t=42")).toBe("https://youtu.be/abc?t=42");
        expect(normaliseUrl("example.com/?si=xyz")).toBe("https://example.com?si=xyz");
    });

    test("removes a fragment, even one that looks like a query or route", () => {
        expect(normaliseUrl("https://example.com/post#comments")).toBe("https://example.com/post");
        expect(normaliseUrl("https://example.com/?id=1#section")).toBe("https://example.com?id=1");
        expect(normaliseUrl("https://example.com/#/route?utm_source=x")).toBe(
            "https://example.com",
        );
        expect(normaliseUrl("https://example.com/post?utm_source=x#frag")).toBe(
            "https://example.com/post",
        );
    });

    test("a bare ? or # is dropped", () => {
        expect(normaliseUrl("https://example.com/?")).toBe("https://example.com");
        expect(normaliseUrl("https://example.com/#")).toBe("https://example.com");
    });

    test("trims surrounding whitespace", () => {
        expect(normaliseUrl("  https://Example.COM/a/  \n")).toBe("https://example.com/a");
    });

    test("empty input stays empty", () => {
        expect(normaliseUrl("")).toBe("");
        expect(normaliseUrl("   ")).toBe("");
    });

    test("an unparseable url is left as it is, minus tracking parameters", () => {
        expect(normaliseUrl("https://")).toBe("https://");
        expect(normaliseUrl("not a url")).toBe("not a url");
        expect(normaliseUrl("https://?utm_source=x&id=1")).toBe("https://?id=1");
    });
});
