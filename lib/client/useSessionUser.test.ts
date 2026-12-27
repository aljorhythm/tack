import { act, renderHook, waitFor } from "@testing-library/react";
import api from "./api";
import useSessionUser from "./useSessionUser";
import { present } from "../../test-helpers/present";

// the router the hook sees: a test changes asPath to navigate
const mockRouter: { push: jest.Mock; reload: jest.Mock; asPath: string; query: { next?: string } } =
    { push: jest.fn(), reload: jest.fn(), asPath: "/", query: {} };
jest.mock("next/router", () => ({ useRouter: () => mockRouter }));

const user = { id: "1", email: "me@example.com", username: "me" };

beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    mockRouter.asPath = "/";
    mockRouter.query = {};
});

afterEach(() => jest.restoreAllMocks());

// The session cookie is HttpOnly, so the page can't see it: it asks the server who is signed in.

test("the server says who is signed in, and the answer is kept for the next page", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(user);

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(result.current[1]).toBe(true);
    expect(JSON.parse(present(localStorage.getItem("sessionUser")))).toEqual(user);
});

test("the kept user shows at once, before the server answers", async () => {
    localStorage.setItem("sessionUser", JSON.stringify(user));
    jest.spyOn(api, "getMe").mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useSessionUser());

    await waitFor(() => expect(result.current[0]).toEqual(user));
    expect(result.current[1]).toBe(true);
});

test.each([
    ["isn't JSON", "{not json"],
    ["isn't a user", JSON.stringify({ name: "me" })],
])(
    "a kept user that %s is no user: signed out until the server says otherwise",
    async (_, kept) => {
        localStorage.setItem("sessionUser", kept);
        jest.spyOn(api, "getMe").mockReturnValue(new Promise(() => {}));

        const { result } = renderHook(() => useSessionUser());

        await waitFor(() => expect(api.getMe).toHaveBeenCalled());
        expect(result.current[0]).toBeNull();
        expect(result.current[1]).toBe(false);
    },
);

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
    mockRouter.asPath = "/login";
    const { result, rerender } = renderHook(() => useSessionUser());
    await waitFor(() => expect(getMe).toHaveBeenCalledTimes(1));

    mockRouter.asPath = "/";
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
    expect(mockRouter.push).toHaveBeenCalledWith("/");
    expect(result.current[3]).toBeNull();
});

test("logging in on the way to connecting an app goes back to that", async () => {
    mockRouter.query = { next: "/oauth/authorize?client_id=a" };
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockResolvedValue("session-token");

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "pw"));

    expect(mockRouter.push).toHaveBeenCalledWith("/oauth/authorize?client_id=a");
});

test("a refused login says so and stays", async () => {
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockRejectedValue(null);

    const { result } = renderHook(() => useSessionUser());
    await act(async () => result.current[2]("me@example.com", "nope"));

    expect(result.current[3]).toBe("Login unsuccessful");
    expect(mockRouter.push).not.toHaveBeenCalled();
});

test("a login refused after too many tries says when to try again", async () => {
    const error = "Too many tries. Try again in 15 minutes.";
    jest.spyOn(api, "getMe").mockResolvedValue(null);
    jest.spyOn(api, "login").mockRejectedValue(new Error(error));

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
    expect(mockRouter.reload).toHaveBeenCalled();
});
