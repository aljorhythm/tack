import { answerTelegram } from "./telegram";
import * as accounts from "../accounts/account-repository";
import * as telegram from "../identity/telegram-repository";

jest.mock("../accounts/account-repository", () => ({ findAccountById: jest.fn() }));
jest.mock("../identity/telegram-repository", () => ({
    connectTelegram: jest.fn(),
    consumeTelegramCode: jest.fn(),
    findTelegramUser: jest.fn(),
}));

const repo = jest.mocked(telegram);
const from = { id: 7, name: "@ana_t" };

// whose Telegram this is, before and after; who the code is for
function given({ owner, codeFor }: { owner: string | null; codeFor: string | null }) {
    jest.resetAllMocks();
    let connected = owner;
    repo.consumeTelegramCode.mockResolvedValue(codeFor);
    repo.findTelegramUser.mockImplementation(async () => connected);
    repo.connectTelegram.mockImplementation(async (userId) => {
        connected ??= userId;
        return connected === userId;
    });
    jest.mocked(accounts.findAccountById).mockImplementation(async (id) =>
        id === "gone" ? null : { id, email: "", username: id },
    );
}

describe("answerTelegram()", () => {
    it("Start with a code connects this Telegram, and says as whom", async () => {
        given({ owner: null, codeFor: "ana" });
        expect(await answerTelegram({ from, code: "c" })).toBe(
            "You're connected to tagpin as @ana.",
        );
        expect(repo.connectTelegram).toHaveBeenCalledWith("ana", from);
    });

    it("says so again when Telegram sends the same Start twice", async () => {
        given({ owner: "ana", codeFor: null });
        expect(await answerTelegram({ from, code: "used" })).toContain("as @ana");
    });

    it("keeps to the first account: someone else's link can't move it", async () => {
        given({ owner: "ana", codeFor: "eve" });
        const answer = await answerTelegram({ from, code: "c" });
        expect(answer).toContain("already connected to @ana");
        expect(answer).toContain("https://tagpin.app/settings");
    });

    it("says when a code doesn't work any more", async () => {
        given({ owner: null, codeFor: null });
        expect(await answerTelegram({ from, code: "old" })).toContain("doesn't work any more");
    });

    it("tells anyone not connected how to, also when their account is gone", async () => {
        given({ owner: null, codeFor: null });
        expect(await answerTelegram({ from, code: null })).toContain("press Connect Telegram");
        expect(repo.consumeTelegramCode).not.toHaveBeenCalled();
        given({ owner: "gone", codeFor: null });
        expect(await answerTelegram({ from, code: null })).toContain("press Connect Telegram");
    });
});
