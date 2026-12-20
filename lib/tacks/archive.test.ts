import {
    toArchive,
    parseArchive,
    archiveKey,
    ARCHIVE,
    ARCHIVE_VERSION,
    InvalidArchiveError,
} from "./archive";
import type { Archive } from "./archive";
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
    const valid = (): Archive =>
        ARCHIVE.parse(
            JSON.parse(
                JSON.stringify(toArchive("joel", [tack], new Date("2026-11-30T00:00:00.000Z"))),
            ),
        );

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

    test("trims the url", () => {
        const archive = valid();
        archive.tacks[0].url = "  https://example.com \n";
        expect(parseArchive(archive)[0].url).toBe("https://example.com");
    });

    const second = (tack: object) => ({ ...valid(), tacks: [valid().tacks[0], tack] });
    test.each([
        ["not an object", "nope", "not a tack export file"],
        ["null", null, "not a tack export file"],
        ["unknown version", { ...valid(), version: 99 }, "unsupported export version: 99"],
        ["no version", { tacks: [] }, "unsupported export version: undefined"],
        ["tacks not a list", { ...valid(), tacks: {} }, "tacks must be a list"],
        ["a tack that isn't an object", { ...valid(), tacks: [null] }, "tack 1: is not an object"],
        ["tack without url", second({ ...valid().tacks[0], url: " " }), "tack 2: url is missing"],
        ["tack with no url", second({ tags: [], title: null }), "tack 2: url is missing"],
        [
            "tags not strings",
            second({ ...valid().tacks[0], tags: [1] }),
            "tack 2: tags must be a list of text",
        ],
        [
            "title a number",
            second({ ...valid().tacks[0], title: 5 }),
            "tack 2: title must be text or empty",
        ],
        [
            "bad date",
            second({ ...valid().tacks[0], created_at: "yesterday" }),
            "tack 2: created_at is not a date",
        ],
    ])("rejects %s, saying what's wrong", (_, input, reason) => {
        expect(() => parseArchive(input)).toThrow(new InvalidArchiveError(reason));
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
