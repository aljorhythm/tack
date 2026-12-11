import {
    toArchive,
    parseArchive,
    archiveKey,
    ARCHIVE_VERSION,
    InvalidArchiveError,
} from "./archive";
import type { Tack } from "./tack";

const tack: Tack = {
    id: "64b7f9d2a1b2c3d4e5f60718",
    userId: "64b7f9d2a1b2c3d4e5f60719",
    url: "https://example.com",
    tags: ["one", "two"],
    title: "Example",
    created_at: new Date("2022-09-26T10:00:00.000Z"),
};

describe("toArchive()", () => {
    test("keeps url, tags, title and created_at, drops ids", () => {
        const archive = toArchive("joel", [tack], new Date("2026-11-30T00:00:00.000Z"));
        expect(archive).toEqual({
            version: ARCHIVE_VERSION,
            exported_at: "2026-11-30T00:00:00.000Z",
            username: "joel",
            tacks: [
                {
                    url: "https://example.com",
                    tags: ["one", "two"],
                    title: "Example",
                    created_at: "2022-09-26T10:00:00.000Z",
                },
            ],
        });
    });
});

describe("parseArchive()", () => {
    const valid = () =>
        JSON.parse(JSON.stringify(toArchive("joel", [tack], new Date("2026-11-30T00:00:00.000Z"))));

    test("round trips an archive", () => {
        expect(parseArchive(valid())).toEqual([
            {
                url: "https://example.com",
                tags: ["one", "two"],
                title: "Example",
                created_at: new Date("2022-09-26T10:00:00.000Z"),
            },
        ]);
    });

    test("sanitizes tags and accepts a null title", () => {
        const archive = valid();
        archive.tacks[0].tags = ["#One", "TWO"];
        archive.tacks[0].title = null;
        const [parsed] = parseArchive(archive);
        expect(parsed.tags).toEqual(["one", "two"]);
        expect(parsed.title).toBeNull();
    });

    test("trims a title, and a blank one becomes null", () => {
        const archive = valid();
        archive.tacks[0].title = "  Example \n page ";
        expect(parseArchive(archive)[0].title).toBe("Example page");
        archive.tacks[0].title = "   ";
        expect(parseArchive(archive)[0].title).toBeNull();
    });

    test.each([
        ["not an object", "nope"],
        ["null", null],
        ["unknown version", { ...valid(), version: 99 }],
        ["tacks not a list", { ...valid(), tacks: {} }],
        ["a tack that isn't an object", { ...valid(), tacks: [null] }],
        ["tack without url", { ...valid(), tacks: [{ ...valid().tacks[0], url: "" }] }],
        ["tags not strings", { ...valid(), tacks: [{ ...valid().tacks[0], tags: [1] }] }],
        ["title a number", { ...valid(), tacks: [{ ...valid().tacks[0], title: 5 }] }],
        ["bad date", { ...valid(), tacks: [{ ...valid().tacks[0], created_at: "yesterday" }] }],
    ])("rejects %s", (_, input) => {
        expect(() => parseArchive(input)).toThrow(InvalidArchiveError);
    });
});

describe("archiveKey()", () => {
    test("is the same for the same url and time, different otherwise", () => {
        const a = { url: "a.com", created_at: new Date("2022-01-01T00:00:00.000Z") };
        expect(archiveKey(a)).toBe(archiveKey({ ...a }));
        expect(archiveKey(a)).not.toBe(archiveKey({ ...a, url: "b.com" }));
        expect(archiveKey(a)).not.toBe(
            archiveKey({ ...a, created_at: new Date("2022-01-02T00:00:00.000Z") }),
        );
    });
});

export {};
