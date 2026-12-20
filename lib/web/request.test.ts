/**
 * @jest-environment node
 */
import type { NextApiResponse } from "next";
import type { User } from "../app/types";
import type { TackApiRequest, TackServerSidePropsContext } from "./request";
import attachUserToRequest, {
    getTackServerSideProps,
    getSessionUser,
    passOnCookies,
    sessionHeaders,
    tackNextConnect,
    withUser,
} from "./request";
import * as z from "zod";
import { sessionUserId } from "../identity/auth";

jest.mock("../identity/auth", () => ({ sessionUserId: jest.fn() }));
jest.mock("../../log", () => ({ logError: jest.fn() }));

const session = jest.mocked(sessionUserId);
const alice = { id: "alice" } as unknown as User;

function request(headers: Record<string, string> = {}, cookies: Record<string, string> = {}) {
    return { headers, cookies } as unknown as TackApiRequest;
}

describe("sessionHeaders()", () => {
    test("the request's headers, a header sent twice joined", () => {
        const headers = sessionHeaders(
            request({
                cookie: "better-auth.session_token=abc",
                "x-forwarded-for": ["a", "b"],
            } as any),
        );
        expect(headers.get("cookie")).toBe("better-auth.session_token=abc");
        expect(headers.get("x-forwarded-for")).toBe("a, b");
        expect(headers.get("authorization")).toBeNull();
    });

    test("a token header becomes a bearer token; sent twice, the first", () => {
        expect(sessionHeaders(request({ token: "t1" })).get("authorization")).toBe("Bearer t1");
        expect(sessionHeaders(request({ token: ["t1", "t2"] } as any)).get("authorization")).toBe(
            "Bearer t1",
        );
    });

    test("a header without a value is left out", () => {
        expect(sessionHeaders(request({ cookie: undefined } as any)).has("cookie")).toBe(false);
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
        expect(session.mock.calls[0][0].get("authorization")).toBe("Bearer t1");
        expect(findUserById).toHaveBeenCalledWith("alice");
    });

    test("a session that can't be read is no user, not an error", async () => {
        session.mockRejectedValue(new Error("database down"));
        const findUserById = jest.fn();
        expect(await getSessionUser(request(), findUserById)).toBeNull();
        expect(findUserById).not.toHaveBeenCalled();
    });
});

describe("passOnCookies()", () => {
    test("every cookie Better Auth set, and nothing when it set none", () => {
        const res = { setHeader: jest.fn() };
        const answer = (cookies: string[]) =>
            ({ headers: { getSetCookie: () => cookies } } as unknown as Response);
        passOnCookies(answer(["a=1; HttpOnly", "b=2"]), res);
        expect(res.setHeader).toHaveBeenCalledWith("Set-Cookie", ["a=1; HttpOnly", "b=2"]);

        res.setHeader.mockReset();
        passOnCookies(answer([]), res);
        expect(res.setHeader).not.toHaveBeenCalled();
    });
});

describe("withUser()", () => {
    function response() {
        const res = { status: jest.fn(), json: jest.fn() };
        res.status.mockReturnValue(res);
        return res as unknown as NextApiResponse & typeof res;
    }

    test("logged out: 401 and the handler doesn't run", async () => {
        const handler = jest.fn();
        const res = response();
        await withUser(handler)(request(), res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ error: "not logged in" });
        expect(handler).not.toHaveBeenCalled();
    });

    test("logged in: the handler gets the user", async () => {
        const handler = jest.fn().mockResolvedValue(undefined);
        const req = Object.assign(request(), { user: alice });
        const res = response();
        await withUser(handler)(req, res);
        expect(handler).toHaveBeenCalledWith(req, res, alice);
        expect(res.status).not.toHaveBeenCalled();
    });
});

test("attachUserToRequest() puts the session's user on the request, then goes on", async () => {
    session.mockReset();
    session.mockResolvedValue("alice");
    const req = request({ token: "t1" });
    const next = jest.fn();

    await attachUserToRequest(jest.fn().mockResolvedValue(alice), jest.fn() as any)(
        req,
        {} as NextApiResponse,
        next,
    );

    expect(req.user).toBe(alice);
    expect(next).toHaveBeenCalled();
});

describe("the user on API requests (tackNextConnect)", () => {
    // a response that says when it has ended: next-connect resolves before async middleware is done
    function apiResponse() {
        let ended: () => void = () => {};
        const done = new Promise<void>((resolve) => (ended = resolve));
        const res = { status: jest.fn(), end: jest.fn(() => ended()), json: jest.fn(), done };
        res.status.mockReturnValue(res);
        return res as unknown as NextApiResponse & typeof res;
    }
    const apiRequest = (method: string, headers: Record<string, string | string[]> = {}) =>
        ({ method, url: "/api/x", headers, cookies: {} } as unknown as TackApiRequest);
    async function call(
        handler: (req: TackApiRequest, res: NextApiResponse) => unknown,
        req: TackApiRequest,
    ) {
        const res = apiResponse();
        await handler(req, res);
        await res.done;
        return res;
    }

    beforeEach(() => session.mockReset());

    test("a handler sees the session's user, or null without one", async () => {
        session.mockResolvedValueOnce("alice").mockResolvedValueOnce(null);
        const findUserById = jest.fn().mockResolvedValue(alice);
        const seen: Array<User | null | undefined> = [];
        const handler = tackNextConnect(findUserById, jest.fn() as any).get(async (req, res) => {
            seen.push(req.user);
            res.status(200).end();
        });

        await call(handler, apiRequest("GET", { token: ["first", "second"] }));
        await call(handler, apiRequest("GET"));

        expect(session.mock.calls[0][0].get("authorization")).toBe("Bearer first");
        expect(findUserById).toHaveBeenCalledWith("alice");
        expect(seen).toEqual([alice, null]);
    });

    test("a handler that throws is a 500; a method with no handler is a 404", async () => {
        const handler = tackNextConnect(jest.fn(), jest.fn() as any).get(async () => {
            throw new Error("boom");
        });

        const failed = await call(handler, apiRequest("GET"));
        expect(failed.status).toHaveBeenCalledWith(500);
        expect(failed.end).toHaveBeenCalledWith("Something broke!");

        const unmatched = await call(handler, apiRequest("POST"));
        expect(unmatched.status).toHaveBeenCalledWith(404);
        expect(unmatched.end).toHaveBeenCalledWith("Page is not found");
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
            const handler = tackNextConnect(jest.fn(), jest.fn() as any).post(async (req, res) => {
                schema.parse(req.body);
                res.status(200).end();
            });
            const req = { ...apiRequest("POST"), body } as TackApiRequest;

            const res = apiResponse();
            res.json.mockImplementation(() => res.end());
            await handler(req, res);
            await res.done;

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ error });
        });

        test("what it parses has no fields the schema doesn't know", () => {
            expect(schema.parse({ name: "a", other: 1 })).toEqual({ name: "a" });
        });
    });
});

describe("getTackServerSideProps()", () => {
    class Visitor {}
    const context = (cookies: Record<string, string> = {}) =>
        ({ req: { headers: {}, cookies } } as unknown as TackServerSidePropsContext);

    beforeEach(() => session.mockReset());

    test("logged in, the page gets the user and no visitor", async () => {
        session.mockResolvedValue("alice");
        const page = jest.fn().mockResolvedValue({ props: {} });
        const ctx = context();

        await getTackServerSideProps(page, jest.fn().mockResolvedValue(alice), Visitor as any)(ctx);

        expect(ctx.user).toBe(alice);
        expect(ctx.notLoggedInUser).toBeUndefined();
        expect(page).toHaveBeenCalledWith(ctx);
    });

    test("logged out, the page gets a visitor", async () => {
        const ctx = context();

        await getTackServerSideProps(
            jest.fn().mockResolvedValue({ props: {} }),
            jest.fn(),
            Visitor as any,
        )(ctx);

        expect(ctx.user).toBeNull();
        expect(ctx.notLoggedInUser).toBeInstanceOf(Visitor);
    });

    test("an account without a chosen username is sent to choose one, whatever the page", async () => {
        session.mockResolvedValue("new");
        const page = jest.fn();
        const pending = { id: "new", usernamePending: true } as unknown as User;

        expect(
            await getTackServerSideProps(
                page,
                jest.fn().mockResolvedValue(pending),
                Visitor as any,
            )(context()),
        ).toEqual({ redirect: { destination: "/login/username", permanent: false } });
        expect(page).not.toHaveBeenCalled();
    });

    test("props become plain JSON: a date is an ISO string", async () => {
        const created_at = new Date("2026-12-01T00:00:00.000Z");
        const result = await getTackServerSideProps(
            jest.fn().mockResolvedValue({ props: { tack: { created_at } } }),
            jest.fn(),
            Visitor as any,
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
                Visitor as any,
            )(context());

        expect(await run(redirect)).toBe(redirect);
        expect(await run(pending)).toBe(pending);
    });
});
