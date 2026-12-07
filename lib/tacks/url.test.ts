import { withoutTracking } from "./url";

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
