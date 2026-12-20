import { act, renderHook, waitFor } from "@testing-library/react";
import { useRouter } from "next/router";
import api from "./api";
import useSessionUser from "./useSessionUser";

jest.mock("next/router", () => ({ useRouter: jest.fn() }));

const user = { id: "1", email: "me@example.com", username: "me" };
const router = { push: jest.fn(), reload: jest.fn() };

beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    jest.mocked(useRouter).mockReturnValue(router as any);
});

afterEach(() => jest.restoreAllMocks());

// The session cookie is HttpOnly, so the page can't see it: it asks the server who is signed in.

test("the server says who is signed in, and the answer is kept for the next page", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(user);

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(result.current[1]).toBe(true);
    expect(JSON.parse(localStorage.getItem("sessionUser")!)).toEqual(user);
});

test("the kept user shows at once, before the server answers", async () => {
    localStorage.setItem("sessionUser", JSON.stringify(user));
    jest.spyOn(api, "getMe").mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(result.current[1]).toBe(true);
});

test("no session (logged out, expired or signed out elsewhere): no user, and the kept one is forgotten", async () => {
    localStorage.setItem("sessionUser", JSON.stringify(user));
    jest.spyOn(api, "getMe").mockResolvedValue(null);

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(localStorage.getItem("sessionUser")).toBeNull());
    expect(result.current[0]).toBeNull();
    expect(result.current[1]).toBe(false);
});

test("after a navigation it asks again: logging in moves to / without reloading", async () => {
    const getMe = jest.spyOn(api, "getMe").mockResolvedValueOnce(null).mockResolvedValueOnce(user);
    jest.mocked(useRouter).mockReturnValue({ ...router, asPath: "/login" } as any);
    const { result, rerender } = renderHook(() => useSessionUser());
    await waitFor(() => expect(getMe).toHaveBeenCalledTimes(1));

    jest.mocked(useRouter).mockReturnValue({ ...router, asPath: "/" } as any);
    rerender();

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(getMe).toHaveBeenCalledTimes(2);
});

test("logging in goes home (the server sets the session cookie)", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockResolvedValue("session-token");

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "pw"));

    expect(api.login).toHaveBeenCalledWith("me@example.com", "pw");
    expect(router.push).toHaveBeenCalledWith("/");
    expect(result.current[3]).toBeNull();
});

test("a refused login says so and stays", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockRejectedValue(null);

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "nope"));

    expect(result.current[3]).toBe("Login unsuccessful");
    expect(router.push).not.toHaveBeenCalled();
});

test("a login refused after too many tries says when to try again", async () => {
    const error = "Too many tries. Try again in 15 minutes.";
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockRejectedValue({ error });

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "nope"));

    expect(result.current[3]).toBe(error);
});

test("logging out ends the session on the server, forgets the user and reloads", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(user);
    jest.spyOn(api, "logout").mockResolvedValue(undefined);

    const { result } = renderHook(() => useSessionUser());
    await waitFor(() => expect(result.current[0]).toEqual(user));
    await act(async () => result.current[4]());

    expect(api.logout).toHaveBeenCalled();
    expect(localStorage.getItem("sessionUser")).toBeNull();
    expect(router.reload).toHaveBeenCalled();
});
