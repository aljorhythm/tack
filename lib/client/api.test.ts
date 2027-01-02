import { SignUpRefusedError } from "../accounts/account";
import api from "./api";

describe("api.getMe", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("gives no user when the token is not accepted", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({ error: "not logged in" }),
        });
        expect(await api.getMe()).toBeNull();
    });

    it("gives the logged-in user", async () => {
        const user = { id: "1", username: "dave", email: "dave@example.invalid" };
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => user,
        });
        expect(await api.getMe()).toEqual(user);
    });
});

// fetch answers once with this status and body; the test reads back what was asked
function answer(status: number, body: unknown) {
    const fetchMock = jest.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    });
    global.fetch = fetchMock;
    return fetchMock;
}

const json = { "Content-Type": "application/json" };

const listedKey = {
    id: "6762a1f0c2a4b9d1e8f70123",
    name: "my script",
    scopes: ["tacks:read"],
    start: "tack_AbCd",
    createdAt: "2026-12-22T00:00:00.000Z",
    app: false,
    lastUsedAt: null,
};

describe("api calls", () => {
    test("telegramLink and disconnectTelegram ask for your Telegram, or say why not", async () => {
        const made = answer(200, { url: "https://t.me/x?start=c" });
        expect(await api.telegramLink()).toBe("https://t.me/x?start=c");
        expect(made).toHaveBeenCalledWith("/api/telegram", { method: "POST" });
        const gone = answer(204, null);
        await api.disconnectTelegram();
        expect(gone).toHaveBeenCalledWith("/api/telegram", { method: "DELETE" });
        answer(401, { error: "not logged in" });
        await expect(api.telegramLink()).rejects.toThrow("not logged in");
        await expect(api.disconnectTelegram()).rejects.toThrow("not logged in");
    });

    test("getTackText reads a tack's text", async () => {
        const fetchMock = answer(200, { text: "the text" });
        expect(await api.getTackText("t1")).toBe("the text");
        expect(fetchMock).toHaveBeenCalledWith("/api/tack/t1/text", {
            method: "GET",
            headers: json,
        });
    });

    test("createLoginLink makes a link, or null when refused", async () => {
        const link = { url: "http://x/login/link?code=c", expiresAt: "2026-12-11T00:10:00Z" };
        const fetchMock = answer(200, link);
        expect(await api.createLoginLink()).toEqual(link);
        expect(fetchMock).toHaveBeenCalledWith("/api/login-links", { method: "POST" });

        answer(401, { error: "not logged in" });
        expect(await api.createLoginLink()).toBeNull();
    });

    test("createApiKey makes a key and gives it this once, or throws the server's reason", async () => {
        const made = { ...listedKey, key: "tack_secret" };
        const fetchMock = answer(201, made);
        expect(await api.createApiKey("my script", ["tacks:read"])).toEqual(made);
        expect(fetchMock).toHaveBeenCalledWith("/api/user/keys", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ name: "my script", scopes: ["tacks:read"] }),
        });

        answer(400, { error: "at most 20 keys: revoke one first" });
        await expect(api.createApiKey("x", ["tacks:read"])).rejects.toThrow("at most 20 keys");
        answer(500, {});
        await expect(api.createApiKey("x", ["tacks:read"])).rejects.toThrow(
            "could not make the key",
        );
    });

    test("revokeApiKey revokes one of my keys, or throws when it can't", async () => {
        const fetchMock = answer(204, undefined);
        await api.revokeApiKey("k1");
        expect(fetchMock).toHaveBeenCalledWith("/api/user/keys/k1", { method: "DELETE" });

        answer(404, { error: "no such key" });
        await expect(api.revokeApiKey("k1")).rejects.toThrow("no such key");
    });

    test("deleteMyTack deletes one of my tacks, or throws the server's reason", async () => {
        const fetchMock = answer(200, true);
        expect(await api.deleteMyTack("t1")).toBe(true);
        expect(fetchMock).toHaveBeenCalledWith("/api/user/tack/t1", {
            method: "DELETE",
            headers: json,
        });

        answer(401, { error: "not logged in" });
        await expect(api.deleteMyTack("t1")).rejects.toThrow("not logged in");
    });

    test("editMyTack sends the tags as typed, or throws the server's reason", async () => {
        const fetchMock = answer(200, true);
        expect(await api.editMyTack("t1", "a #b")).toBe(true);
        expect(fetchMock).toHaveBeenCalledWith("/api/user/tack/t1", {
            method: "PATCH",
            headers: json,
            body: JSON.stringify({ tagsString: "a #b" }),
        });

        answer(401, { error: "not logged in" });
        await expect(api.editMyTack("t1", "a")).rejects.toThrow("not logged in");
    });

    test("signUp gives the response, or throws it when refused", async () => {
        const fetchMock = answer(200, { errors: {}, id: "u1" });
        expect(await api.signUp("me@example.com", "pw", "me")).toEqual({ errors: {}, id: "u1" });
        expect(fetchMock).toHaveBeenCalledWith("/api/user", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ email: "me@example.com", password: "pw", username: "me" }),
        });

        const refused = { errors: { email: "email already taken" } };
        answer(400, refused);
        await expect(api.signUp("me@example.com", "pw", "me")).rejects.toMatchObject(refused);
        await expect(api.signUp("me@example.com", "pw", "me")).rejects.toBeInstanceOf(
            SignUpRefusedError,
        );
    });

    test("login gives the token, or throws the error when refused", async () => {
        const fetchMock = answer(200, { token: "jwt" });
        expect(await api.login("me@example.com", "pw")).toBe("jwt");
        expect(fetchMock).toHaveBeenCalledWith("/api/token", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ email: "me@example.com", password: "pw" }),
        });

        answer(400, null);
        await expect(api.login("me@example.com", "nope")).rejects.toThrow("Login unsuccessful");
        answer(401, { error: "not logged in" });
        await expect(api.login("me@example.com", "nope")).rejects.toThrow("not logged in");
    });

    test("an answer that isn't what the API says is an error, not a wrong value", async () => {
        answer(200, { id: "t1" });
        await expect(api.getMyTack("t1")).rejects.toThrow();
        answer(200, { token: 1 });
        await expect(api.login("me@example.com", "pw")).rejects.toThrow();
        answer(200, "yes");
        await expect(api.deleteMyTack("t1")).rejects.toThrow();
    });

    test("logout ends the session on the server", async () => {
        const fetchMock = answer(200, { success: true });
        await api.logout();
        expect(fetchMock).toHaveBeenCalledWith("/api/auth/sign-out", {
            method: "POST",
            headers: json,
            body: "{}",
        });
    });

    test("addTack sends the tack input, or throws the server's reason", async () => {
        const fetchMock = answer(200, { id: "t1" });
        expect(await api.addTack("https://example.com #a")).toEqual({ id: "t1" });
        expect(fetchMock).toHaveBeenCalledWith("/api/tack", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ inputString: "https://example.com #a" }),
        });

        answer(401, { error: "not logged in" });
        await expect(api.addTack("https://example.com")).rejects.toThrow("not logged in");
    });

    test("an error page instead of the API's answer says what couldn't be done", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: false,
            status: 500,
            json: async (): Promise<unknown> => JSON.parse("Something broke!"),
        });
        await expect(api.addTack("https://example.com")).rejects.toThrow(
            "the server had a problem",
        );
        await expect(api.renameMyTag("a", "b")).rejects.toThrow("could not rename the tag");
    });

    test("importTacks sends the file, and throws the server's reason when refused", async () => {
        const fetchMock = answer(200, { imported: 2, skipped: 0 });
        expect(await api.importTacks({ version: 1, tacks: [] })).toEqual({
            imported: 2,
            skipped: 0,
        });
        expect(fetchMock).toHaveBeenCalledWith("/api/user/import", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ version: 1, tacks: [] }),
        });

        answer(400, { error: "not a tagpin export file" });
        await expect(api.importTacks({})).rejects.toThrow("not a tagpin export file");
        answer(500, {});
        await expect(api.importTacks({})).rejects.toThrow("could not import");
    });

    test("getMyTags gives my tags, or none when refused", async () => {
        const fetchMock = answer(200, [{ tag: "a", count: 1 }]);
        expect(await api.getMyTags()).toEqual([{ tag: "a", count: 1 }]);
        expect(fetchMock).toHaveBeenCalledWith("/api/user/tags");

        answer(401, { error: "not logged in" });
        expect(await api.getMyTags()).toEqual([]);
    });

    test("renameMyTag renames, and throws the server's reason when refused", async () => {
        const fetchMock = answer(200, { to: "b", tacks: 2 });
        expect(await api.renameMyTag("a", "b")).toEqual({ to: "b", tacks: 2 });
        expect(fetchMock).toHaveBeenCalledWith("/api/user/tags", {
            method: "PATCH",
            headers: json,
            body: JSON.stringify({ from: "a", to: "b" }),
        });

        answer(400, { error: "a tag is one word, without spaces" });
        await expect(api.renameMyTag("a", "b c")).rejects.toThrow(
            "a tag is one word, without spaces",
        );
        answer(500, {});
        await expect(api.renameMyTag("a", "b")).rejects.toThrow("could not rename the tag");
    });

    test("googleSignInUrl gives where to go, or throws", async () => {
        const fetchMock = answer(200, { url: "https://accounts.google.com/x" });
        expect(await api.googleSignInUrl("/next")).toBe("https://accounts.google.com/x");
        expect(fetchMock).toHaveBeenCalledWith("/api/auth/google", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ next: "/next" }),
        });

        answer(404, {});
        await expect(api.googleSignInUrl()).rejects.toThrow("could not start Google sign-in");
    });

    test("answerApp gives where to go back to, or throws the server's reason", async () => {
        const fetchMock = answer(200, { url: "https://claude.ai/x" });
        expect(await api.answerApp({ state: "s" }, true)).toBe("https://claude.ai/x");
        expect(fetchMock).toHaveBeenCalledWith("/api/oauth/authorize", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ state: "s", allow: true }),
        });

        answer(400, { error: "at most 20" });
        await expect(api.answerApp({}, true)).rejects.toThrow("at most 20");
    });

    test("chooseUsername sets it, and throws the server's reason when refused", async () => {
        const fetchMock = answer(200, { username: "alice" });
        expect(await api.chooseUsername("alice")).toBe("alice");
        expect(fetchMock).toHaveBeenCalledWith("/api/user/username", {
            method: "POST",
            headers: json,
            body: JSON.stringify({ username: "alice" }),
        });

        answer(400, { error: "username already taken" });
        await expect(api.chooseUsername("alice")).rejects.toThrow("username already taken");
        answer(500, {});
        await expect(api.chooseUsername("alice")).rejects.toThrow("could not set the username");
    });

    test("getMyTack reads one of my tacks, its date a date, or throws the server's reason", async () => {
        const tack = {
            id: "t1",
            url: "https://example.com",
            title: null,
            tags: ["a"],
            created_at: "2026-12-20T09:15:00.000Z",
            userId: "u1",
        };
        const fetchMock = answer(200, tack);
        expect(await api.getMyTack("t1")).toEqual({
            ...tack,
            created_at: new Date("2026-12-20T09:15:00.000Z"),
        });
        expect(fetchMock).toHaveBeenCalledWith("/api/user/tack/t1", { headers: json });

        answer(401, { error: "not logged in" });
        await expect(api.getMyTack("t1")).rejects.toThrow("not logged in");
    });
});
