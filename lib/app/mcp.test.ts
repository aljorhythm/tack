/**
 * @jest-environment node
 */
import type { Tack } from "../tacks/tack";
import { MAX_TEXT, listTags, mcpHandler, readTack, searchTacks } from "./mcp";
import { logError } from "../../log";

jest.mock("../../log", () => ({ log: jest.fn(), logError: jest.fn() }));

const id = "6762a1f0c2a4b9d1e8f70123";
const tack = (fields: Partial<Tack> = {}): Tack => ({
    id,
    url: "https://example.com/a",
    tags: ["testing", "react"],
    title: "A page",
    created_at: new Date("2026-12-01T10:00:00.000Z"),
    userId: "6762a1f0c2a4b9d1e8f70999",
    ...fields,
});

const user = {
    getMyTacks: jest.fn(),
    getTack: jest.fn(),
    getTackText: jest.fn(),
    getMyPopularTags: jest.fn(),
};
const ownOrigin = "https://tack.example";
const words = ({ content }: { content: { text: string }[] }) => content[0].text;

beforeEach(() => jest.resetAllMocks());

describe("search_tacks", () => {
    test("says each tack's title, url, id, day and tags", async () => {
        user.getMyTacks.mockResolvedValue([tack(), tack({ title: null, tags: [] })]);
        expect(words(await searchTacks(user, { query: " testing ", limit: 20 }))).toBe(
            [
                "2 found, newest first:",
                `A page\nhttps://example.com/a\nid: ${id}, saved 2026-12-01, tags: testing react`,
                `(no title)\nhttps://example.com/a\nid: ${id}, saved 2026-12-01, tags: none`,
            ].join("\n\n"),
        );
        expect(user.getMyTacks).toHaveBeenCalledWith("testing");
    });

    test("says how many more there are than it shows", async () => {
        user.getMyTacks.mockResolvedValue([tack(), tack(), tack()]);
        const found = words(await searchTacks(user, { limit: 2 }));
        expect(found).toContain("The newest 2 of 3 tacks");
        expect(found.match(/id: /g)).toHaveLength(2);
    });

    test("a blank query is the newest tacks, and nothing found says so", async () => {
        user.getMyTacks.mockResolvedValue([]);
        expect(words(await searchTacks(user, { query: " ", limit: 20 }))).toBe("No tacks yet.");
        expect(user.getMyTacks).toHaveBeenCalledWith(null);
        expect(words(await searchTacks(user, { query: "later", limit: 20 }))).toContain(
            'No tacks match "later"',
        );
    });
});

describe("read_tack", () => {
    test("answers the tack and its page's text", async () => {
        user.getTack.mockResolvedValue(tack());
        user.getTackText.mockResolvedValue("The text.");
        const read = words(await readTack(user, id, ownOrigin));
        expect(read).toMatch(/^A page\n/);
        expect(read).toMatch(/\n\nThe text\.$/);
        expect(user.getTackText).toHaveBeenCalledWith(id, ownOrigin);
    });

    test("cuts a long page, and says so", async () => {
        user.getTack.mockResolvedValue(tack());
        user.getTackText.mockResolvedValue("a".repeat(MAX_TEXT) + "END");
        const read = words(await readTack(user, id, ownOrigin));
        expect(read).not.toContain("END");
        expect(read).toContain(`(cut: the page has ${MAX_TEXT + 3} characters)`);
    });

    test("refuses an id that isn't one of your tacks, without fetching", async () => {
        user.getTack.mockResolvedValue(null);
        const refused = await readTack(user, id, ownOrigin);
        expect(refused).toMatchObject({ isError: true });
        expect(words(refused)).toContain("none of your tacks has the id");
        expect(user.getTackText).not.toHaveBeenCalled();
    });

    test("a page that can't be read still says which tack it is", async () => {
        user.getTack.mockResolvedValue(tack());
        user.getTackText.mockResolvedValue(null);
        const refused = await readTack(user, id, ownOrigin);
        expect(refused).toMatchObject({ isError: true });
        expect(words(refused)).toContain("https://example.com/a");
    });
});

test("list_tags says each tag with its count", async () => {
    user.getMyPopularTags.mockResolvedValue([
        { tag: "testing", count: 3 },
        { tag: "react", count: 1 },
    ]);
    expect(words(await listTags(user))).toBe("testing (3)\nreact (1)");
    user.getMyPopularTags.mockResolvedValue([]);
    expect(words(await listTags(user))).toBe("No tags yet.");
});

describe("the server", () => {
    const send = async (method: string, params: object = {}) => {
        const response = await mcpHandler(user, ownOrigin, "abc1234").fetch(
            new Request("https://tack.example/api/mcp", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json, text/event-stream",
                },
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
            }),
        );
        return await response.text();
    };

    test("offers three tools, each calling its code", async () => {
        user.getMyTacks.mockResolvedValue([tack()]);
        user.getTack.mockResolvedValue(tack());
        user.getTackText.mockResolvedValue("The text.");
        user.getMyPopularTags.mockResolvedValue([{ tag: "testing", count: 3 }]);

        const listed = await send("tools/list");
        for (const name of ["search_tacks", "read_tack", "list_tags"]) {
            expect(listed).toContain(`"name":"${name}"`);
        }
        const call = (name: string, args: object = {}) =>
            send("tools/call", { name, arguments: args });
        expect(await call("search_tacks")).toContain("1 found");
        expect(await call("read_tack", { id })).toContain("The text.");
        expect(await call("list_tags")).toContain("testing (3)");
    });

    test("an argument that's wrong is refused with the reason", async () => {
        const refused = await send("tools/call", { name: "read_tack", arguments: { id: "one" } });
        expect(refused).toContain("24 letters and digits");
        expect(user.getTack).not.toHaveBeenCalled();
    });

    test("an error inside is logged, and not told to the agent", async () => {
        const error = new Error("mongodb://secret-host refused");
        user.getMyPopularTags.mockRejectedValue(error);
        const answer = await send("tools/call", { name: "list_tags", arguments: {} });
        expect(answer).toContain("Something broke in tack");
        expect(answer).not.toContain("secret-host");
        expect(logError).toHaveBeenCalledWith(error);
    });
});
