/**
 * @jest-environment node
 */
import type { NextApiResponse } from "next";
import type { User } from "../app/types";
import type { TackApiRequest, TackServerSidePropsContext } from "./request";
import attachUserToRequest, {
    getFirstParamValue,
    getTackServerSideProps,
    getUserFromToken,
    tackNextConnect,
    withUser,
} from "./request";
import { verifyToken } from "../identity/token";

jest.mock("../identity/token", () => ({ verifyToken: jest.fn() }));
jest.mock("../../log", () => ({ logError: jest.fn() }));

const verify = verifyToken as jest.MockedFunction<typeof verifyToken>;
const alice = { id: "alice" } as unknown as User;

function request(headers: Record<string, string> = {}, cookies: Record<string, string> = {}) {
    return { headers, cookies } as unknown as TackApiRequest;
}

describe("getUserFromToken()", () => {
    beforeEach(() => verify.mockReset());

    test("no token, no user", async () => {
        const findUserById = jest.fn();
        expect(await getUserFromToken(request(), findUserById)).toBeNull();
        expect(findUserById).not.toHaveBeenCalled();
    });

    test("the token header finds the user, before the cookie", async () => {
        verify.mockResolvedValue({ id: "alice" });
        const findUserById = jest.fn().mockResolvedValue(alice);
        const user = await getUserFromToken(
            request({ token: "header-token" }, { token: "cookie-token" }),
            findUserById,
        );
        expect(user).toBe(alice);
        expect(verify).toHaveBeenCalledWith("header-token");
        expect(findUserById).toHaveBeenCalledWith("alice");
    });

    test("without the header, the token cookie is used", async () => {
        verify.mockResolvedValue({ id: "alice" });
        await getUserFromToken(request({}, { token: "cookie-token" }), jest.fn());
        expect(verify).toHaveBeenCalledWith("cookie-token");
    });

    test("an invalid token is no user, not an error", async () => {
        verify.mockRejectedValue(new Error("invalid signature"));
        const findUserById = jest.fn();
        expect(await getUserFromToken(request({ token: "forged" }), findUserById)).toBeNull();
        expect(findUserById).not.toHaveBeenCalled();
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

test("attachUserToRequest() puts the token's user on the request, then goes on", async () => {
    verify.mockReset();
    verify.mockResolvedValue({ id: "alice" });
    const req = request({ token: "jwt" });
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

    beforeEach(() => verify.mockReset());

    test("a handler sees the user from the token, or null without one", async () => {
        verify.mockResolvedValue({ id: "alice" });
        const findUserById = jest.fn().mockResolvedValue(alice);
        const seen: Array<User | null | undefined> = [];
        const handler = tackNextConnect(findUserById, jest.fn() as any).get(async (req, res) => {
            seen.push(req.user);
            res.status(200).end();
        });

        await call(handler, apiRequest("GET", { token: ["first", "second"] }));
        await call(handler, apiRequest("GET"));

        expect(verify).toHaveBeenCalledWith("first");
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
});

describe("getTackServerSideProps()", () => {
    class Visitor {}
    const context = (cookies: Record<string, string> = {}) =>
        ({ req: { headers: {}, cookies } } as unknown as TackServerSidePropsContext);

    beforeEach(() => verify.mockReset());

    test("logged in, the page gets the user and no visitor", async () => {
        verify.mockResolvedValue({ id: "alice" });
        const page = jest.fn().mockResolvedValue({ props: {} });
        const ctx = context({ token: "jwt" });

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

describe("getFirstParamValue()", () => {
    test("the value, or the first of several, or null when absent", () => {
        expect(getFirstParamValue({ q: "a" }, "q")).toBe("a");
        expect(getFirstParamValue({ q: ["a", "b"] }, "q")).toBe("a");
        expect(getFirstParamValue({}, "q")).toBeNull();
        expect(getFirstParamValue(undefined, "q")).toBeNull();
    });
});
