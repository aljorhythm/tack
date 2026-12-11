import { act, renderHook, waitFor } from "@testing-library/react";
import { useCookies } from "react-cookie";
import { useRouter } from "next/router";
import api from "./api";
import useSessionUser from "./useSessionUser";

jest.mock("next/router", () => ({ useRouter: jest.fn() }));
jest.mock("react-cookie", () => ({ useCookies: jest.fn() }));

const user = { id: "1", email: "me@example.com", username: "me" };
const router = { push: jest.fn(), reload: jest.fn() };
const setCookie = jest.fn();
const removeCookie = jest.fn();

function withCookies(cookies: { token?: string }) {
    jest.mocked(useCookies).mockReturnValue([cookies, setCookie, removeCookie] as any);
}

beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    jest.mocked(useRouter).mockReturnValue(router as any);
});

afterEach(() => jest.restoreAllMocks());

test("without a token: logged out, and the stored user is forgotten", async () => {
    localStorage.setItem("sessionUser", JSON.stringify(user));
    withCookies({});

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(localStorage.getItem("sessionUser")).toBeNull());
    expect(result.current[0]).toBeNull();
    expect(result.current[1]).toBe(false);
});

test("with a token and a stored user: that user, without asking the server", async () => {
    localStorage.setItem("sessionUser", JSON.stringify(user));
    withCookies({ token: "jwt" });
    const getMe = jest.spyOn(api, "getMe");

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(result.current[1]).toBe(true);
    expect(getMe).not.toHaveBeenCalled();
});

test("with a token and no stored user: asks the server and stores the answer", async () => {
    withCookies({ token: "jwt" });
    jest.spyOn(api, "getMe").mockResolvedValue(user);

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(JSON.parse(localStorage.getItem("sessionUser")!)).toEqual(user);
});

test("with a token the server doesn't accept: no user, and nothing stored", async () => {
    withCookies({ token: "stale" });
    const getMe = jest.spyOn(api, "getMe").mockResolvedValue(null);

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(getMe).toHaveBeenCalled());
    expect(result.current[0]).toBeNull();
    expect(localStorage.getItem("sessionUser")).toBeNull();
});

test("logging in sets the token cookie and goes home", async () => {
    withCookies({});
    jest.spyOn(api, "login").mockResolvedValue("jwt");

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "pw"));

    expect(api.login).toHaveBeenCalledWith("me@example.com", "pw");
    expect(setCookie).toHaveBeenCalledWith("token", "jwt");
    expect(router.push).toHaveBeenCalledWith("/");
    expect(result.current[3]).toBeNull();
});

test("a refused login says so and sets no cookie", async () => {
    withCookies({});
    jest.spyOn(api, "login").mockRejectedValue({ error: "wrong password" });

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "nope"));

    expect(result.current[3]).toBe("Login unsuccessful");
    expect(setCookie).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
});

test("logging out removes the token cookie and reloads", async () => {
    withCookies({ token: "jwt" });
    jest.spyOn(api, "getMe").mockResolvedValue(user);

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[4]());

    expect(removeCookie).toHaveBeenCalledWith("token");
    expect(router.reload).toHaveBeenCalled();
});
