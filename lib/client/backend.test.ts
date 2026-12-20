import api from "./api";
import { server } from "./backend";

test("the app's screens talk to the server, and show a user's tacks on their profile", () => {
    expect(server.api).toBe(api);
    expect(server.tacksHref("me")).toEqual({ pathname: "/profile/me" });
    expect(server.tacksHref("me", null)).toEqual({ pathname: "/profile/me" });
    expect(server.tacksHref("me", "a b")).toEqual({
        pathname: "/profile/me",
        query: { query: "a b" },
    });
    // an empty search finds nothing, rather than showing everything
    expect(server.tacksHref("me", "")).toEqual({ pathname: "/profile/me", query: { query: "" } });
});
