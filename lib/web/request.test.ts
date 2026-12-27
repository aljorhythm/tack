/**
 * @jest-environment node
 */
import type { NextApiResponse } from "next";
import type { IncomingHttpHeaders } from "node:http";
import type { User } from "../app/types";
import type { TackApiRequest, TackServerSidePropsContext } from "./request";
import attachUserToRequest, {
    BODY_FIELDS,
    getTackServerSideProps,
    bearerOf,
    getRequestUser,
    getSessionUser,
    passOnCookies,
    sessionHeaders,
    tackNextConnect,
    withUser,
    noSuchEndpoint,
} from "./request";
import * as z from "zod";
import { sessionUserId } from "../identity/auth";
import { newAppToken } from "../identity/api-key";
import { lookUpApiKey } from "../identity/api-key-repository";
import { keyTokenClaims, signKeyToken, tokenSecretFrom } from "../identity/key-token";
import { FakeUser, FakeVisitor } from "../../test-helpers/fake-users";
import { apiRequest, apiResponse, pageContext } from "../../test-helpers/next-api";
import { refusal } from "../shared/error-message";
import { present } from "../../test-helpers/present";

jest.mock("../identity/auth", () => ({ sessionUserId: jest.fn() }));
jest.mock("../identity/api-key-repository", () => ({ lookUpApiKey: jest.fn() }));
jest.mock("../../log", () => ({ logError: jest.fn() }));

const session = jest.mocked(sessionUserId);
const apiKey = jest.mocked(lookUpApiKey);
const alice = new FakeUser();

function request(headers: IncomingHttpHeaders = {}): TackApiRequest {
    return apiRequest({ headers });
}

describe("sessionHeaders()", () => {
    test("the request's headers, a header sent twice joined", () => {
        const headers = sessionHeaders(
            request({
                cookie: "better-auth.session_token=abc",
                "x-forwarded-for": ["a", "b"],
            }),
        );
        expect(headers.get("cookie")).toBe("better-auth.session_token=abc");
        expect(headers.get("x-forwarded-for")).toBe("a, b");
        expect(headers.get("authorization")).toBeNull();
    });

    test("a token header becomes a bearer token; sent twice, the first", () => {
        expect(sessionHeaders(request({ token: "t1" })).get("authorization")).toBe("Bearer t1");
        expect(sessionHeaders(request({ token: ["t1", "t2"] })).get("authorization")).toBe(
            "Bearer t1",
        );
    });

    test("a header without a value is left out", () => {
        expect(sessionHeaders(request({ cookie: undefined })).has("cookie")).toBe(false);
    });
});

describe("getSessionUser()", () => {
    beforeEach(() => session.mockReset());

    test("no session, no user", async () => {
        session.mockResolvedValue(null);
        const findUserById = jest.fn();
        expect(await getSessionUser(request(), findUserById)).toBeNull();
        expect(findUserById).not.toHaveBeenCalled();
    });

    test("the session's account is the user", async () => {
        session.mockResolvedValue("alice");
        const findUserById = jest.fn().mockResolvedValue(alice);
        expect(await getSessionUser(request({ token: "t1" }), findUserById)).toBe(alice);
        expect(present(session.mock.calls[0])[0].get("authorization")).toBe("Bearer t1");
        expect(findUserById).toHaveBeenCalledWith("alice");
    });

    test("a session that can't be read is no user, not an error", async () => {
        session.mockRejectedValue(new Error("database down"));
        const findUserById = jest.fn();
        expect(await getSessionUser(request(), findUserById)).toBeNull();
        expect(findUserById).not.toHaveBeenCalled();
    });
});

describe("BODY_FIELDS", () => {
    test("a body's fields, still to be checked; a body that isn't an object has none", () => {
        expect(BODY_FIELDS.parse({ code: "c", n: 1 })).toEqual({ code: "c", n: 1 });
        expect(BODY_FIELDS.parse(undefined)).toEqual({});
        expect(BODY_FIELDS.parse("code=c")).toEqual({});
        expect(BODY_FIELDS.parse(["c"])).toEqual({});
    });
});

describe("passOnCookies()", () => {
    test("every cookie Better Auth set, and nothing when it set none", () => {
        const res = { setHeader: jest.fn() };
        const answer = (cookies: string[]) => ({ headers: { getSetCookie: () => cookies } });
        passOnCookies(answer(["a=1; HttpOnly", "b=2"]), res);
        expect(res.setHeader).toHaveBeenCalledWith("Set-Cookie", ["a=1; HttpOnly", "b=2"]);

        res.setHeader.mockReset();
        passOnCookies(answer([]), res);
        expect(res.setHeader).not.toHaveBeenCalled();
    });
});

test("noSuchEndpoint() names the call, without its query, which may hold what someone searched", () => {
    for (const [url, call] of [
        ["/api/v1/tacks?query=mine", "GET /api/v1/tacks"],
        [undefined, "GET "],
    ]) {
        const res = apiResponse();
        noSuchEndpoint(Object.assign(request(), { url }), res);
        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith(refusal(`no such endpoint: ${call}`));
    }
});

describe("withUser()", () => {
    const response = apiResponse;

    test("logged out: 401 and the handler doesn't run", async () => {
        const handler = jest.fn();
        const res = response();
        await withUser("tacks:read", handler)(request(), res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith(refusal("not logged in"));
        expect(handler).not.toHaveBeenCalled();
    });

    test("a session: the handler gets the user, whatever it needs", async () => {
        const handler = jest.fn().mockResolvedValue(undefined);
        const req = Object.assign(request(), { user: alice, access: "session" as const });
        const res = response();
        await withUser("session", handler)(req, res);
        expect(handler).toHaveBeenCalledWith(req, res, alice);
        expect(res.status).not.toHaveBeenCalled();
    });

    test("a key: the handler runs only for a scope the key has", async () => {
        const handler = jest.fn().mockResolvedValue(undefined);
        const req = Object.assign(request(), { user: alice, access: ["tacks:read" as const] });

        const allowed = response();
        await withUser("tacks:read", handler)(req, allowed);
        expect(handler).toHaveBeenCalledTimes(1);

        const refused = response();
        await withUser("tacks:write", handler)(req, refused);
        expect(refused.status).toHaveBeenCalledWith(403);
        expect(refused.json).toHaveBeenCalledWith(refusal("this key can't tacks:write"));

        const account = response();
        await withUser("session", handler)(req, account);
        expect(account.status).toHaveBeenCalledWith(403);
        expect(account.json).toHaveBeenCalledWith(refusal("an API key can't do this"));
        expect(handler).toHaveBeenCalledTimes(1);
    });

    test("a list of scopes: a key with any of them gets in", async () => {
        const handler = jest.fn().mockResolvedValue(undefined);
        const either = withUser(["tacks:read", "tacks:write"], handler);

        const writer = Object.assign(request(), { user: alice, access: ["tacks:write" as const] });
        await either(writer, response());
        expect(handler).toHaveBeenCalledTimes(1);

        const refused = response();
        const other = Object.assign(request(), { user: alice, access: ["keys:read" as const] });
        await either(other, refused);
        expect(refused.status).toHaveBeenCalledWith(403);
        expect(refused.json).toHaveBeenCalledWith(
            refusal("this key can't tacks:read or tacks:write"),
        );
        expect(handler).toHaveBeenCalledTimes(1);
    });

    test("a user with no access recorded can do nothing", async () => {
        const handler = jest.fn();
        const res = response();
        await withUser("tacks:read", handler)(Object.assign(request(), { user: alice }), res);
        expect(res.status).toHaveBeenCalledWith(403);
        expect(handler).not.toHaveBeenCalled();
    });
});

test("bearerOf(): the token header or a bearer, or nothing", () => {
    expect(bearerOf(request({ token: "t1" }))).toBe("t1");
    expect(bearerOf(request({ authorization: "Bearer t2" }))).toBe("t2");
    expect(bearerOf(request({}))).toBe("");
});

describe("getRequestUser()", () => {
    const key = "tack_" + "k".repeat(43);
    beforeEach(() => {
        session.mockReset();
        apiKey.mockReset();
    });

    test("an API key, in the token header or as a bearer: its user and scopes, not a session", async () => {
        apiKey.mockResolvedValue({ id: "k1", userId: "alice", scopes: ["tacks:read"] });
        const findUserById = jest.fn().mockResolvedValue(alice);

        for (const headers of [{ token: key }, { authorization: `Bearer ${key}` }]) {
            expect(await getRequestUser(request(headers), findUserById)).toEqual({
                user: alice,
                access: ["tacks:read"],
            });
        }
        expect(apiKey).toHaveBeenCalledWith(key);
        expect(findUserById).toHaveBeenCalledWith("alice");
        expect(session).not.toHaveBeenCalled();
    });

    test("a connected app's token is somebody only where apps are let in", async () => {
        apiKey.mockResolvedValue({ id: "a1", userId: "alice", scopes: ["tacks:read"] });
        const findUserById = jest.fn().mockResolvedValue(alice);
        const req = request({ authorization: `Bearer ${newAppToken()}` });

        expect(await getRequestUser(req, findUserById)).toBeNull();
        expect(apiKey).not.toHaveBeenCalled();
        expect(session).not.toHaveBeenCalled();
        expect(await getRequestUser(req, findUserById, { apps: true })).toEqual({
            user: alice,
            access: ["tacks:read"],
        });
    });

    test("an unknown or revoked key is nobody: no falling back to a session", async () => {
        apiKey.mockResolvedValue(null);
        expect(await getRequestUser(request({ token: key }), jest.fn())).toBeNull();
        expect(session).not.toHaveBeenCalled();
    });

    test("a key whose account is gone is nobody", async () => {
        apiKey.mockResolvedValue({ id: "k1", userId: "gone", scopes: ["tacks:read"] });
        expect(
            await getRequestUser(request({ token: key }), jest.fn().mockResolvedValue(null)),
        ).toBeNull();
    });

    test("a token from a key: its user and scopes from its signature, with no lookup", async () => {
        process.env.AUTH_TOKEN_SECRET = "a test auth secret";
        const claims = keyTokenClaims(
            { id: "k1", userId: "alice", scopes: ["tacks:write"] },
            new Date(),
        );
        const token = signKeyToken(claims, tokenSecretFrom());
        const findUserById = jest.fn().mockResolvedValue(alice);

        expect(await getRequestUser(request({ token }), findUserById)).toEqual({
            user: alice,
            access: ["tacks:write"],
        });
        expect(findUserById).toHaveBeenCalledWith("alice");
        expect(apiKey).not.toHaveBeenCalled();
        expect(session).not.toHaveBeenCalled();
    });

    test("a token that fails its check, or whose account is gone, is nobody", async () => {
        process.env.AUTH_TOKEN_SECRET = "a test auth secret";
        const claims = keyTokenClaims({ id: "k1", userId: "alice", scopes: [] }, new Date());
        const token = signKeyToken(claims, tokenSecretFrom());
        expect(await getRequestUser(request({ token: token + "x" }), jest.fn())).toBeNull();
        expect(
            await getRequestUser(request({ token }), jest.fn().mockResolvedValue(null)),
        ).toBeNull();
        expect(session).not.toHaveBeenCalled();
    });

    test("otherwise the session's user, who can do everything; no session, nobody", async () => {
        session.mockResolvedValueOnce("alice").mockResolvedValueOnce(null);
        const findUserById = jest.fn().mockResolvedValue(alice);
        expect(await getRequestUser(request({ token: "t1" }), findUserById)).toEqual({
            user: alice,
            access: "session",
        });
        expect(await getRequestUser(request(), findUserById)).toBeNull();
        expect(apiKey).not.toHaveBeenCalled();
    });
});

test("attachUserToRequest() puts the session's user and access on the request, then goes on", async () => {
    session.mockReset();
    session.mockResolvedValue("alice");
    const req = request({ token: "t1" });
    const next = jest.fn();

    await attachUserToRequest(jest.fn().mockResolvedValue(alice), FakeUser)(
        req,
        apiResponse(),
        next,
    );

    expect(req.user).toBe(alice);
    expect(req.access).toBe("session");
    expect(next).toHaveBeenCalled();
});

describe("the user on API requests (tackNextConnect)", () => {
    // next-connect waits for the response to finish, which ending it or answering JSON does
    function endingResponse() {
        const res = apiResponse();
        res.end.mockImplementation(() => res.emit("finish"));
        res.json.mockImplementation(() => res.emit("finish"));
        return res;
    }
    const request = (method: string, headers: IncomingHttpHeaders = {}) =>
        apiRequest({ method, headers });
    async function call(
        handler: (req: TackApiRequest, res: NextApiResponse) => unknown,
        req: TackApiRequest,
    ) {
        const res = endingResponse();
        await handler(req, res);
        return res;
    }

    beforeEach(() => session.mockReset());

    test("a handler sees the session's user, or null without one", async () => {
        session.mockResolvedValueOnce("alice").mockResolvedValueOnce(null);
        const findUserById = jest.fn().mockResolvedValue(alice);
        const seen: Array<User | null | undefined> = [];
        const handler = tackNextConnect(findUserById, FakeUser).get(async (req, res) => {
            seen.push(req.user);
            res.status(200).end();
        });

        await call(handler, request("GET", { token: ["first", "second"] }));
        await call(handler, request("GET"));

        expect(present(session.mock.calls[0])[0].get("authorization")).toBe("Bearer first");
        expect(findUserById).toHaveBeenCalledWith("alice");
        expect(seen).toEqual([alice, null]);
    });

    test("a handler that throws is a 500; a method with no handler is a 404", async () => {
        const handler = tackNextConnect(jest.fn(), FakeUser).get(async () => {
            throw new Error("boom");
        });

        const failed = await call(handler, request("GET"));
        expect(failed.status).toHaveBeenCalledWith(500);
        expect(failed.end).toHaveBeenCalledWith("Something broke!");

        const unmatched = await call(
            handler,
            Object.assign(request("POST"), { url: "/api/tack?query=mine" }),
        );
        expect(unmatched.status).toHaveBeenCalledWith(404);
        expect(unmatched.json).toHaveBeenCalledWith(refusal("no such endpoint: POST /api/tack"));
    });

    describe("a request a handler can't parse is a 400 that says what's wrong", () => {
        const schema = z.object({ name: z.string("must be text") });

        test.each([
            [{}, "name: must be text"],
            [{ name: 1 }, "name: must be text"],
            ["name=a", "send a JSON object"],
            [[], "send a JSON object"],
            [undefined, "send a JSON object"],
        ])("%j", async (body, error) => {
            const handler = tackNextConnect(jest.fn(), FakeUser).post(async (req, res) => {
                schema.parse(req.body);
                res.status(200).end();
            });
            const req = apiRequest({ method: "POST", body });

            const res = endingResponse();
            res.json.mockImplementation(() => res.end());
            await handler(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith(refusal(error));
        });

        test("what it parses has no fields the schema doesn't know", () => {
            expect(schema.parse({ name: "a", other: 1 })).toEqual({ name: "a" });
        });
    });
});

describe("getTackServerSideProps()", () => {
    const Visitor = FakeVisitor;
    const context = (): TackServerSidePropsContext => pageContext();

    beforeEach(() => session.mockReset());

    test("logged in, the page gets the user and no visitor", async () => {
        session.mockResolvedValue("alice");
        const page = jest.fn().mockResolvedValue({ props: {} });
        const ctx = context();

        await getTackServerSideProps(page, jest.fn().mockResolvedValue(alice), Visitor)(ctx);

        expect(ctx.user).toBe(alice);
        expect(ctx.notLoggedInUser).toBeUndefined();
        expect(page).toHaveBeenCalledWith(ctx);
    });

    test("logged out, the page gets a visitor", async () => {
        const ctx = context();

        await getTackServerSideProps(
            jest.fn().mockResolvedValue({ props: {} }),
            jest.fn(),
            Visitor,
        )(ctx);

        expect(ctx.user).toBeNull();
        expect(ctx.notLoggedInUser).toBeInstanceOf(Visitor);
    });

    test("an account without a chosen username is sent to choose one, whatever the page", async () => {
        session.mockResolvedValue("new");
        const page = jest.fn();
        const pending = new FakeUser({ usernamePending: true });

        expect(
            await getTackServerSideProps(
                page,
                jest.fn().mockResolvedValue(pending),
                Visitor,
            )(context()),
        ).toEqual({ redirect: { destination: "/login/username", permanent: false } });
        expect(page).not.toHaveBeenCalled();
    });

    test("props become plain JSON: a date is an ISO string", async () => {
        const created_at = new Date("2026-12-01T00:00:00.000Z");
        const result = await getTackServerSideProps(
            jest.fn().mockResolvedValue({ props: { tack: { created_at } } }),
            jest.fn(),
            Visitor,
        )(context());

        expect(result).toEqual({ props: { tack: { created_at: "2026-12-01T00:00:00.000Z" } } });
    });

    test("a redirect, or props still to come, pass through as they are", async () => {
        const redirect = { redirect: { destination: "/login", permanent: false } };
        const pending = { props: Promise.resolve({ a: 1 }) };
        const run = (result: unknown) =>
            getTackServerSideProps(
                jest.fn().mockResolvedValue(result),
                jest.fn(),
                Visitor,
            )(context());

        expect(await run(redirect)).toBe(redirect);
        expect(await run(pending)).toBe(pending);
    });
});
