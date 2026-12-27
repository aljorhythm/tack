import { ObjectId } from "mongodb";
import { UserClass, asUser, findUser, findUserById } from "./user";
import * as tacks from "../tacks/tack-repository";
import * as accounts from "../accounts/account-repository";
import * as pageContent from "../page-content/page-content";
import type { Tack } from "../tacks/tack";
import { InvalidTagRenameError } from "../tacks/tags";
import { InvalidArchiveError } from "../tacks/archive";

jest.mock("../tacks/tack-repository", () => ({
    getTacksByUserId: jest.fn(),
    createTack: jest.fn(),
    createTacks: jest.fn(),
    updateTack: jest.fn(),
    getTack: jest.fn(),
    groupTagsByUserId: jest.fn(),
    countTacksByUserId: jest.fn(),
    deleteTackWithUserId: jest.fn(),
    renameTagByUserId: jest.fn(),
}));
jest.mock("../accounts/account-repository", () => ({
    findAccount: jest.fn(),
    findAccountById: jest.fn(),
    setChosenUsername: jest.fn(),
}));
jest.mock("../page-content/page-content", () => ({
    getText: jest.fn(),
    getTitle: jest.fn(),
}));

const repo = jest.mocked(tacks);
const accountRepo = jest.mocked(accounts);
const pages = jest.mocked(pageContent);

const userId = new ObjectId().toHexString();
const tackId = new ObjectId().toHexString();
const ownOrigin = "https://tack.example";
const account = { id: userId, email: "me@example.com", username: "me" };
const me = () => new UserClass(account);
const tack = (fields: Partial<Tack> = {}): Tack => ({
    id: tackId,
    url: "https://example.com/a",
    tags: ["a"],
    title: "A",
    created_at: new Date("2026-12-01T00:00:00.000Z"),
    userId,
    ...fields,
});

beforeEach(() => jest.resetAllMocks());

test("editing tags: a double space or a lone # adds no empty tag", () => {
    expect(UserClass.tagsStringToTags("#hello  # #Bye ")).toEqual(["hello", "bye"]);
});

test("toObject is the account without anything else", () => {
    expect(me().toObject()).toEqual(account);
});

test("an account made with Google says its username is still to be chosen, and sets it", async () => {
    const pending = new UserClass({ ...account, usernamePending: true });
    expect(pending.usernamePending).toBe(true);
    accountRepo.setChosenUsername.mockResolvedValue("chosen");
    expect(await pending.chooseUsername("me2")).toBe("me2");
    expect(accountRepo.setChosenUsername).toHaveBeenCalledWith(userId, "me2");
});

describe("adding a tack", () => {
    test("a new url is saved with its tags and the page's title, tidied", async () => {
        repo.getTack.mockResolvedValue(null);
        pages.getTitle.mockResolvedValue("  The\n title ");
        repo.createTack.mockResolvedValue("new-id");

        expect(
            await me().addTack({ inputString: "https://example.com/b #One two" }, ownOrigin),
        ).toEqual({
            id: "new-id",
        });
        expect(repo.getTack).toHaveBeenCalledWith({
            userId: new ObjectId(userId),
            url: "https://example.com/b",
        });
        expect(pages.getTitle).toHaveBeenCalledWith("https://example.com/b", { ownOrigin });
        expect(repo.createTack).toHaveBeenCalledTimes(1);
        const [{ created_at, ...created }] = repo.createTack.mock.calls[0];
        expect(created).toEqual({
            url: "https://example.com/b",
            tags: ["one", "two"],
            title: "The title",
            userId: new ObjectId(userId),
        });
        expect(created_at).toBeInstanceOf(Date);
    });

    test("two forms of the same url find the same tack, stored in normalised form", async () => {
        repo.getTack.mockResolvedValue(null);
        pages.getTitle.mockResolvedValue("Example");
        repo.createTack.mockResolvedValue("new-id");

        await me().addTack({ inputString: "Example.COM/a/?utm_source=x#top #One" }, ownOrigin);

        expect(repo.getTack).toHaveBeenCalledWith({
            userId: new ObjectId(userId),
            url: "https://example.com/a",
        });
        expect(pages.getTitle).toHaveBeenCalledWith("https://example.com/a", { ownOrigin });
        const [{ created_at, ...created }] = repo.createTack.mock.calls[0];
        expect(created).toEqual({
            url: "https://example.com/a",
            tags: ["one"],
            title: "Example",
            userId: new ObjectId(userId),
        });
        expect(created_at).toBeInstanceOf(Date);
    });

    test("a url I already have gets only its new tags, in the same tack", async () => {
        repo.getTack.mockResolvedValue(tack({ tags: ["a", "b"] }));

        expect(await me().addTack({ inputString: "https://example.com/a b c" }, ownOrigin)).toEqual(
            {
                id: tackId,
                alreadySaved: { addedTags: ["c"] },
            },
        );
        expect(repo.updateTack).toHaveBeenCalledWith(
            { userId: new ObjectId(userId), _id: new ObjectId(tackId) },
            { $set: { tags: ["a", "b", "c"] } },
        );
        expect(repo.createTack).not.toHaveBeenCalled();
    });

    test("a url I already have, with no new tags, changes nothing", async () => {
        repo.getTack.mockResolvedValue(tack({ tags: ["a"] }));

        expect(await me().addTack({ inputString: "https://example.com/a a" }, ownOrigin)).toEqual({
            id: tackId,
            alreadySaved: { addedTags: [] },
        });
        expect(repo.updateTack).not.toHaveBeenCalled();
    });

    test("a tack the database didn't save is an error", async () => {
        repo.getTack.mockResolvedValue(null);
        pages.getTitle.mockResolvedValue(null);
        repo.createTack.mockResolvedValue(null);

        await expect(
            me().addTack({ inputString: "https://example.com/c" }, ownOrigin),
        ).rejects.toThrow("failed to create tack");
    });
});

describe("my tacks", () => {
    test("editing tags sets them on my tack only, and says whether it changed", async () => {
        repo.updateTack.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

        expect(await me().editTags(tackId, "#X y")).toBe(true);
        expect(repo.updateTack).toHaveBeenCalledWith(
            { userId: new ObjectId(userId), _id: new ObjectId(tackId) },
            { $set: { tags: ["x", "y"] } },
        );
        expect(await me().editTags(tackId, "z")).toBe(false);
    });

    test("deleting says whether one of my tacks was deleted", async () => {
        repo.deleteTackWithUserId.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

        expect(await me().deleteMyTack(tackId)).toBe(true);
        expect(repo.deleteTackWithUserId).toHaveBeenCalledWith(userId, tackId);
        expect(await me().deleteMyTack(tackId)).toBe(false);
    });

    test("getting a tack looks among mine only", async () => {
        repo.getTack.mockResolvedValue(tack());

        expect(await me().getTack(tackId)).toEqual(tack());
        expect(repo.getTack).toHaveBeenCalledWith({
            userId: new ObjectId(userId),
            _id: new ObjectId(tackId),
        });
    });

    test("listing: all of them, filtered by a query, or none for an empty query", async () => {
        repo.getTacksByUserId.mockResolvedValue([tack()]);

        expect(await me().getMyTacks()).toEqual([tack()]);
        expect(repo.getTacksByUserId).toHaveBeenLastCalledWith(userId, undefined);

        await me().getMyTacks("a -b");
        expect(repo.getTacksByUserId).toHaveBeenLastCalledWith(
            userId,
            UserClass.queryToGetTacksFilter("a -b"),
        );

        repo.getTacksByUserId.mockClear();
        expect(await me().getMyTacks("")).toEqual([]);
        expect(repo.getTacksByUserId).not.toHaveBeenCalled();
    });

    test("tag counts and tack counts are mine, or another user's when asked", async () => {
        repo.groupTagsByUserId.mockResolvedValue([{ tag: "a", count: 2 }]);
        repo.countTacksByUserId.mockResolvedValue(3);

        expect(await me().getMyPopularTags()).toEqual([{ tag: "a", count: 2 }]);
        expect(repo.groupTagsByUserId).toHaveBeenLastCalledWith(userId);
        expect(await me().getTagCountsByUserId("other")).toEqual([{ tag: "a", count: 2 }]);
        expect(repo.groupTagsByUserId).toHaveBeenLastCalledWith("other");
        expect(await me().countTacksByUserId("other")).toBe(3);
        expect(repo.countTacksByUserId).toHaveBeenCalledWith("other");
    });

    test("renaming a tag renames it on my tacks, with the name as stored", async () => {
        repo.renameTagByUserId.mockResolvedValue(2);

        expect(await me().renameMyTag({ from: "gitflow", to: "#Git-Flow" })).toEqual({
            to: "git-flow",
            tacks: 2,
        });
        expect(repo.renameTagByUserId).toHaveBeenCalledWith(userId, "gitflow", "git-flow");
    });

    test("a rename that isn't a tag touches nothing", async () => {
        await expect(me().renameMyTag({ from: "a", to: "b c" })).rejects.toThrow(
            InvalidTagRenameError,
        );
        expect(repo.renameTagByUserId).not.toHaveBeenCalled();
    });
});

describe("another user's tacks", () => {
    test("by their id: all, filtered by a query, or none for an empty query", async () => {
        repo.getTacksByUserId.mockResolvedValue([tack()]);

        expect(await me().getTacksByUserId("other")).toEqual([tack()]);
        expect(repo.getTacksByUserId).toHaveBeenLastCalledWith("other", undefined);

        await me().getTacksByUserId("other", "a");
        expect(repo.getTacksByUserId).toHaveBeenLastCalledWith(
            "other",
            UserClass.queryToGetTacksFilter("a"),
        );

        repo.getTacksByUserId.mockClear();
        expect(await me().getTacksByUserId("other", "")).toEqual([]);
        expect(repo.getTacksByUserId).not.toHaveBeenCalled();
    });

    test("a tack's text is read from its url, or null for no such tack of mine", async () => {
        repo.getTack.mockResolvedValueOnce(tack()).mockResolvedValueOnce(null);
        pages.getText.mockResolvedValue("the text");

        expect(await me().getTackText(tackId, ownOrigin)).toBe("the text");
        expect(repo.getTack).toHaveBeenCalledWith({
            userId: new ObjectId(userId),
            _id: new ObjectId(tackId),
        });
        expect(pages.getText).toHaveBeenCalledWith("https://example.com/a", { ownOrigin });
        expect(await me().getTackText(tackId, ownOrigin)).toBeNull();
    });

    test("a user by username, or null", async () => {
        accountRepo.findAccount.mockResolvedValueOnce(account).mockResolvedValueOnce(null);

        expect((await me().getUserByUsername("me"))?.toObject()).toEqual(account);
        expect(accountRepo.findAccount).toHaveBeenCalledWith({ username: "me" });
        expect(await me().getUserByUsername("nobody")).toBeNull();
    });
});

describe("export and import", () => {
    test("export is my tacks as an archive under my username", async () => {
        repo.getTacksByUserId.mockResolvedValue([tack()]);

        const archive = await me().exportMyTacks();
        expect(repo.getTacksByUserId).toHaveBeenCalledWith(userId);
        expect(archive).toMatchObject({
            version: 1,
            username: "me",
            tacks: [
                {
                    url: "https://example.com/a",
                    tags: ["a"],
                    title: "A",
                    created_at: "2026-12-01T00:00:00.000Z",
                },
            ],
        });
    });

    test("import adds what I don't have yet, once, as mine", async () => {
        repo.getTacksByUserId.mockResolvedValue([tack()]);
        repo.createTacks.mockResolvedValue(1);
        const have = {
            url: "https://example.com/a",
            tags: ["a"],
            title: "A",
            created_at: "2026-12-01T00:00:00.000Z",
        };
        const fresh = { ...have, url: "https://example.com/new" };

        expect(await me().importTacks({ version: 1, tacks: [have, fresh, fresh] })).toEqual({
            imported: 1,
            skipped: 2,
        });
        expect(repo.createTacks).toHaveBeenCalledWith([
            {
                url: "https://example.com/new",
                tags: ["a"],
                title: "A",
                created_at: new Date("2026-12-01T00:00:00.000Z"),
                userId: new ObjectId(userId),
            },
        ]);
    });

    test("an invalid file imports nothing", async () => {
        await expect(me().importTacks({ version: 99 })).rejects.toThrow(InvalidArchiveError);
        expect(repo.createTacks).not.toHaveBeenCalled();
    });
});

describe("finding users", () => {
    test("an account is a user; no account is null", () => {
        expect(asUser(account)?.toObject()).toEqual(account);
        expect(asUser(null)).toBeNull();
    });

    test("by id, or by any filter", async () => {
        accountRepo.findAccountById.mockResolvedValue(account);
        accountRepo.findAccount.mockResolvedValue(account);

        expect((await findUserById(userId))?.toObject()).toEqual(account);
        expect(accountRepo.findAccountById).toHaveBeenCalledWith(userId);
        expect((await findUser({ email: "me@example.com" }))?.toObject()).toEqual(account);
        expect(accountRepo.findAccount).toHaveBeenCalledWith({ email: "me@example.com" });
    });
});
