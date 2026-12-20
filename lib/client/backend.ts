import { createContext, useContext } from "react";
import api from "./api";

// What the tack screens talk to. The app's is the server; /demo has its own in the page
// (lib/demo), so the demo is the real screens, without an account or a server.
export type Backend = {
    api: Pick<
        typeof api,
        "getMyTags" | "addTack" | "editMyTack" | "getMyTack" | "deleteMyTack" | "getTackText"
    >;
    // where a user's tacks are shown, all of them or those a query finds
    tacksHref: (
        username: string,
        query?: string | null,
    ) => { pathname: string; query?: { query: string } };
};

export function hrefWithQuery(pathname: string, query?: string | null) {
    // an empty query is still one: it finds nothing
    return typeof query === "string" ? { pathname, query: { query } } : { pathname };
}

export const server: Backend = {
    api,
    tacksHref: (username, query) => hrefWithQuery(`/profile/${username}`, query),
};

export const BackendContext = createContext<Backend>(server);

export const useBackend = () => useContext(BackendContext);
