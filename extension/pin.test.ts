import manifest from "./manifest.json";
import { canPin, loggedOut, pin, SERVER } from "./pin";

const page = { url: "https://example.com/post", tags: " testing  tdd " };
const answer = (status: number, body: unknown) =>
    jest.fn(async () => ({ ok: status === 200, status, json: async () => body }));

describe("pin()", () => {
    test("sends the page and its tags to tagpin, as whoever is logged in", async () => {
        const fetch = answer(200, { id: "1" });
        expect(await pin(page, fetch)).toEqual({ pinned: true });
        expect(fetch).toHaveBeenCalledWith("https://tagpin.app/api/tack", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inputString: "https://example.com/post testing tdd" }),
        });
    });

    test("without a login, it says so", async () => {
        const refused = await pin(page, answer(401, { error: "not logged in" }));
        expect(refused).toEqual({ pinned: false, loggedOut: true });
    });

    test("any other refusal says what tagpin said, or that it couldn't be pinned", async () => {
        expect(await pin(page, answer(400, { error: "start with a url" }))).toEqual({
            pinned: false,
            why: "start with a url",
        });
        // a proxy's error page isn't JSON
        const notJson = async () => Promise.reject(new SyntaxError("Unexpected token <"));
        const broken = jest.fn(async () => ({ ok: false, status: 502, json: notJson }));
        expect(await pin(page, broken)).toEqual({ pinned: false, why: "Couldn't pin it." });
    });

    test("no connection says so", async () => {
        const offline = jest.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
        expect(await pin(page, offline)).toEqual({
            pinned: false,
            why: "Couldn't reach tagpin. Are you online?",
        });
    });
});

describe("loggedOut()", () => {
    test("only when tagpin says so: no answer isn't a reason to log in", async () => {
        const fetch = answer(401, { error: "not logged in" });
        expect(await loggedOut(fetch)).toBe(true);
        expect(fetch).toHaveBeenCalledWith("https://tagpin.app/api/user", {
            credentials: "include",
        });
        expect(await loggedOut(answer(200, { username: "sam" }))).toBe(false);
        const offline = jest.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
        expect(await loggedOut(offline)).toBe(false);
    });
});

describe("canPin()", () => {
    test("a web page can be pinned, and the browser's own pages can't", () => {
        expect(canPin("https://example.com/")).toBe(true);
        expect(canPin("http://example.com/")).toBe(true);
        for (const url of ["chrome://settings", "file:///notes.txt", "", undefined]) {
            expect(canPin(url)).toBe(false);
        }
    });
});

test("the manifest lets the extension reach tagpin, and nothing else", () => {
    expect(manifest.host_permissions).toEqual([`${SERVER}/*`]);
});
