/**
 * @jest-environment node
 */
import type { Tack } from "../tacks/tack";
import type { Access } from "../identity/api-key";
import { MAX_TEXT, editTags, listTags, mcpHandler, readTack, saveLink, searchTacks } from "./mcp";
import { logError } from "../../log";
import { present } from "../../test-helpers/present";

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
    addTack: jest.fn(),
    editTags: jest.fn(),
};
const ownOrigin = "https://tack.example";
const words = ({ content }: { content: { text: string }[] }) => present(content[0]).text;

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

describe("save_link", () => {
    const url = "https://example.com/a";

    test("saves the url with its tags, and says its id", async () => {
        user.addTack.mockResolvedValue({ id });
        const saved = await saveLink(user, { url, tags: ["#Testing", "react"] }, ownOrigin);
        expect(words(saved)).toBe(`Saved. id: ${id}, tags: testing react`);
        const inputString = `${url} #Testing react`;
        expect(user.addTack).toHaveBeenCalledWith({ inputString }, ownOrigin);
        expect(words(await saveLink(user, { url, tags: [] }, ownOrigin))).toContain("tags: none");
    });

    test("a url you had says so, and which tags it added", async () => {
        const again = async (addedTags: string[]) => {
            user.addTack.mockResolvedValue({ id, alreadySaved: { addedTags } });
            return words(await saveLink(user, { url, tags: ["react"] }, ownOrigin));
        };
        const already = `It was saved already, so there's no new tack. id: ${id}.`;
        expect(await again(["react"])).toBe(`${already} Added to its tags: react.`);
        expect(await again([])).toBe(already);
    });
});

describe("edit_tags", () => {
    test("replaces the tags, each once, without saying what they were", async () => {
        user.getTack.mockResolvedValue(tack({ tags: ["private"] }));
        const edited = await editTags(user, { id, tags: ["#Done", "done", "react"] });
        expect(words(edited)).toBe("Its tags are now: done react");
        expect(user.editTags).toHaveBeenCalledWith(id, "done react");
        expect(words(await editTags(user, { id, tags: [] }))).toBe("Its tags are now: none");
    });

    test("refuses an id that isn't one of your tacks", async () => {
        user.getTack.mockResolvedValue(null);
        const refused = await editTags(user, { id, tags: ["done"] });
        expect(refused).toMatchObject({ isError: true });
        expect(words(refused)).toContain("none of your tacks has the id");
        expect(user.editTags).not.toHaveBeenCalled();
    });
});

describe("the server", () => {
    const send = async (method: string, params: object = {}, access: Access = "session") => {
        const response = await mcpHandler(user, access, ownOrigin, "abc1234").fetch(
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

    test("offers only the tools the key's scopes allow", async () => {
        const offered = async (access: Access) => {
            const listed = await send("tools/list", {}, access);
            return [...listed.matchAll(/"name":"(\w+)"/g)].map(([, name]) => name);
        };
        const reads = ["search_tacks", "read_tack", "list_tags"];
        const writes = ["save_link", "edit_tags"];
        expect(await offered(["tacks:read"])).toEqual(reads);
        expect(await offered(["tacks:write"])).toEqual(writes);
        expect(await offered(["tacks:read", "tacks:write"])).toEqual([...reads, ...writes]);

        const save = { name: "save_link", arguments: { url: "https://example.com/a" } };
        await send("tools/call", save, ["tacks:read"]);
        expect(user.addTack).not.toHaveBeenCalled();
    });

    test("each tool calls its code", async () => {
        user.getMyTacks.mockResolvedValue([tack()]);
        user.getTack.mockResolvedValue(tack());
        user.getTackText.mockResolvedValue("The text.");
        user.getMyPopularTags.mockResolvedValue([{ tag: "testing", count: 3 }]);

        user.addTack.mockResolvedValue({ id });

        const call = (name: string, args: object = {}) =>
            send("tools/call", { name, arguments: args });
        expect(await call("search_tacks")).toContain("1 found");
        expect(await call("read_tack", { id })).toContain("The text.");
        expect(await call("list_tags")).toContain("testing (3)");
        expect(await call("save_link", { url: "https://example.com/a" })).toContain("Saved.");
        expect(await call("edit_tags", { id, tags: ["done"] })).toContain("are now: done");
    });

    test("an argument that's wrong is refused with the reason", async () => {
        const refused = await send("tools/call", { name: "read_tack", arguments: { id: "one" } });
        expect(refused).toContain("24 letters and digits");
        expect(user.getTack).not.toHaveBeenCalled();

        const save = (args: object) => send("tools/call", { name: "save_link", arguments: args });
        expect(await save({ url: "javascript:alert(1)" })).toContain("starting with https://");
        expect(await save({ url: "https://example.com/a b" })).toContain("no spaces");
        expect(await save({ url: "https://example.com/a", tags: ["to read"] })).toContain(
            "a tag is one word",
        );
        expect(user.addTack).not.toHaveBeenCalled();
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
