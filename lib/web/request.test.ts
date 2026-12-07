/**
 * @jest-environment node
 */
import type { NextApiResponse } from "next";
import type { User } from "../app/types";
import type { TackApiRequest } from "./request";
import { getFirstParamValue, getUserFromToken, withUser } from "./request";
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

describe("getFirstParamValue()", () => {
    test("the value, or the first of several, or null when absent", () => {
        expect(getFirstParamValue({ q: "a" }, "q")).toBe("a");
        expect(getFirstParamValue({ q: ["a", "b"] }, "q")).toBe("a");
        expect(getFirstParamValue({}, "q")).toBeNull();
        expect(getFirstParamValue(undefined, "q")).toBeNull();
    });
});
