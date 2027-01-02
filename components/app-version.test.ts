import { buildVersion, describeVersion } from "./app-version";

const sha = "0123456789abcdef0123456789abcdef01234567";
const now = new Date("2026-12-02T12:00:00.000Z");

describe("describeVersion()", () => {
    test("shows the short sha linking to the commit on GitHub", () => {
        const version = describeVersion({ sha, builtAt: "2026-12-02T09:00:00.000Z" }, now);
        expect(version.sha).toBe("0123456");
        expect(version.href).toBe(`https://github.com/aljorhythm/tagpin/commit/${sha}`);
    });

    test("shows dev without a link in the dev server", () => {
        const version = describeVersion({ sha: "dev", builtAt: null }, now);
        expect(version).toEqual({ sha: "dev", href: null, builtAgo: null, builtAt: null });
    });

    test("shows no sha when it could not be found at build time", () => {
        const version = describeVersion({ sha: "", builtAt: null }, now);
        expect(version.sha).toBeNull();
        expect(version.href).toBeNull();
    });

    test.each([
        ["2026-12-02T11:59:30.000Z", "just now"],
        ["2026-12-02T11:55:00.000Z", "5 minutes ago"],
        ["2026-12-02T09:00:00.000Z", "3 hours ago"],
        ["2026-12-01T09:00:00.000Z", "yesterday"],
        ["2026-11-22T12:00:00.000Z", "10 days ago"],
        ["2026-09-02T12:00:00.000Z", "3 months ago"],
        ["2024-12-02T12:00:00.000Z", "2 years ago"],
    ])("built at %s reads %s", (builtAt, builtAgo) => {
        const version = describeVersion({ sha, builtAt }, now);
        expect(version.builtAgo).toBe(builtAgo);
        expect(version.builtAt).toBe(builtAt);
    });

    test("a missing or unreadable build time shows nothing", () => {
        expect(describeVersion({ sha, builtAt: "" }, now).builtAgo).toBeNull();
        expect(describeVersion({ sha, builtAt: "not a date" }, now).builtAgo).toBeNull();
    });
});

test("a build that wasn't given its sha or time has neither", () => {
    expect(buildVersion).toEqual({ sha: null, builtAt: null });
});
