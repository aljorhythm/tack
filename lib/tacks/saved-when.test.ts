/**
 * @jest-environment node
 */
import { savedRange, savedWhen } from "./saved-when";

describe("savedWhen()", () => {
    test.each([
        ["Week", "week"],
        ["month", "month"],
        ["2026", "2026"],
        ["2026-11", "2026-11"],
        ["2024-02-29", "2024-02-29"],
        ["2026-10..2026-11-15", "2026-10..2026-11-15"],
        ["2026-10..", "2026-10.."],
        ["..2026", "..2026"],
    ])("%s is a time", (text, when) => {
        expect(savedWhen(text)).toBe(when);
    });

    test.each([
        "",
        "..",
        "weekly",
        "26-11",
        "0050",
        "2026-1",
        "2026-13",
        "2026-02-30",
        "2026-11-1",
        "2026-11-01T10",
        "week..2026",
        "2026..2027..2028",
    ])("%s isn't", (text) => {
        expect(savedWhen(text)).toBeNull();
    });
});

describe("savedRange()", () => {
    const now = new Date("2026-12-27T10:30:00Z");
    const range = (when: string) => {
        const { from, to } = savedRange(when, now);
        return [from?.toISOString(), to?.toISOString()];
    };

    test("week and month are the last 7 and 30 days, up to now and whatever comes after", () => {
        expect(range("week")).toEqual(["2026-12-20T10:30:00.000Z", undefined]);
        expect(range("month")).toEqual(["2026-11-27T10:30:00.000Z", undefined]);
    });

    test("a year, a month or a day is all of it", () => {
        expect(range("2026")).toEqual(["2026-01-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
        expect(range("2026-12")).toEqual(["2026-12-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
        expect(range("2026-11-30")).toEqual([
            "2026-11-30T00:00:00.000Z",
            "2026-12-01T00:00:00.000Z",
        ]);
    });

    test("a range holds both its ends, and can be open", () => {
        expect(range("2026-10..2026-11-15")).toEqual([
            "2026-10-01T00:00:00.000Z",
            "2026-11-16T00:00:00.000Z",
        ]);
        expect(range("2026-10..")).toEqual(["2026-10-01T00:00:00.000Z", undefined]);
        expect(range("..2026-10")).toEqual([undefined, "2026-11-01T00:00:00.000Z"]);
    });

    test("what isn't a time has no ends", () => {
        expect(range("weak")).toEqual([undefined, undefined]);
    });
});
