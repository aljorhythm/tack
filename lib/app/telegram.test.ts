import { answerTelegram } from "./telegram";
import { UserClass, findUserById } from "./user";
import * as telegram from "../identity/telegram-repository";

jest.mock("./user", () => ({ findUserById: jest.fn(), UserClass: class {} }));
jest.mock("../identity/telegram-repository", () => ({
    connectTelegram: jest.fn(),
    consumeTelegramCode: jest.fn(),
    findTelegramUser: jest.fn(),
    lastTelegramUrl: jest.fn(),
    rememberTelegramUrl: jest.fn(),
}));

const repo = jest.mocked(telegram);
const from = { id: 7, name: "@ana_t" };
const addTack = jest.fn();

// whose Telegram this is, before and after; who the code is for
function given({ owner, codeFor = null }: { owner: string | null; codeFor?: string | null }) {
    jest.resetAllMocks();
    let connected = owner;
    repo.consumeTelegramCode.mockResolvedValue(codeFor);
    repo.findTelegramUser.mockImplementation(async () => connected);
    repo.connectTelegram.mockImplementation(async (userId) => {
        connected ??= userId;
        return connected === userId;
    });
    repo.lastTelegramUrl.mockResolvedValue(null);
    jest.mocked(findUserById).mockImplementation(async (id) => {
        const user = new UserClass({ id, email: "", username: id });
        return id === "gone"
            ? null
            : Object.assign(user, { addTack, toObject: () => ({ id, email: "", username: id }) });
    });
}

const say = (message: { code?: string; url?: string; words?: string }) =>
    answerTelegram({ from, code: null, url: null, words: "", ...message }, "http://here");

describe("connecting", () => {
    it("Start with a code connects this Telegram, and says as whom", async () => {
        given({ owner: null, codeFor: "ana" });
        expect(await say({ code: "c" })).toContain("You're connected to tagpin as @ana.");
        expect(repo.connectTelegram).toHaveBeenCalledWith("ana", from);
    });

    it("says so again when Telegram sends the same Start twice", async () => {
        given({ owner: "ana" });
        expect(await say({ code: "used" })).toContain("as @ana");
    });

    it("keeps to the first account: someone else's link can't move it", async () => {
        given({ owner: "ana", codeFor: "eve" });
        const answer = await say({ code: "c" });
        expect(answer).toContain("already connected to @ana");
        expect(answer).toContain("https://tagpin.app/settings");
    });

    it("says when a code doesn't work any more", async () => {
        given({ owner: null });
        expect(await say({ code: "old" })).toContain("doesn't work any more");
    });

    it("saves nothing for anyone not connected, and says how to, also when their account is gone", async () => {
        given({ owner: null });
        expect(await say({ url: "https://a.invalid" })).toContain("press Connect Telegram");
        expect(repo.consumeTelegramCode).not.toHaveBeenCalled();
        given({ owner: "gone" });
        expect(await say({ url: "https://a.invalid" })).toContain("press Connect Telegram");
        expect(addTack).not.toHaveBeenCalled();
    });
});

describe("pinning", () => {
    const url = "https://a.invalid/x";

    it("pins a link, and remembers it for the tags that may follow", async () => {
        given({ owner: "ana" });
        addTack.mockResolvedValue({ id: "1" });
        expect(await say({ url })).toBe("Pinned. To tag it, send the tags.");
        expect(addTack).toHaveBeenCalledWith({ inputString: url }, "http://here");
        expect(repo.rememberTelegramUrl).toHaveBeenCalledWith(7, url);
    });

    it("pins a link with the words sent with it as tags", async () => {
        given({ owner: "ana" });
        addTack.mockResolvedValue({ id: "1" });
        expect(await say({ url, words: "#Later reading" })).toBe("Pinned, tagged later reading.");
        expect(addTack).toHaveBeenCalledWith(
            { inputString: `${url} #Later reading` },
            "http://here",
        );
    });

    it("says when you had it, and which tags are new", async () => {
        given({ owner: "ana" });
        addTack.mockResolvedValue({ id: "1", alreadySaved: { addedTags: [] } });
        expect(await say({ url })).toBe("You had this one already.");
        addTack.mockResolvedValue({ id: "1", alreadySaved: { addedTags: ["later"] } });
        expect(await say({ url, words: "later" })).toBe("You had this one already. Added later.");
    });

    it("words without a link are tags for the one just sent", async () => {
        given({ owner: "ana" });
        repo.lastTelegramUrl.mockResolvedValue(url);
        addTack.mockResolvedValue({ id: "1", alreadySaved: { addedTags: ["test", "tags"] } });
        expect(await say({ words: "Test tags" })).toBe("Tagged test tags.");
        expect(addTack).toHaveBeenCalledWith({ inputString: `${url} Test tags` }, "http://here");
        addTack.mockResolvedValue({ id: "1", alreadySaved: { addedTags: [] } });
        expect(await say({ words: "test" })).toBe("It has those tags already.");
    });

    it("words with no link lately save nothing, nor does a command or a photo", async () => {
        given({ owner: "ana" });
        expect(await say({ words: "hello" })).toContain("Send a link");
        repo.lastTelegramUrl.mockResolvedValue(url);
        expect(await say({ words: "/help" })).toContain("Send a link");
        expect(await say({})).toContain("Send a link");
        expect(addTack).not.toHaveBeenCalled();
    });
});
