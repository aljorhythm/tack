import { AUTHORIZE_PATH } from "../shared/authorize-path";

// Where signing in leads: home, or back to the app someone was connecting (?next=…). Only that page:
// anything else in `next`, another site above all, is home.
export function returnPath(next: unknown): string {
    return typeof next === "string" && next.startsWith(`${AUTHORIZE_PATH}?`) ? next : "/";
}

// A page on the way (logging in, choosing a username) that keeps where it leads.
export function withNext(page: string, next: unknown): string {
    const path = returnPath(next);
    return path === "/" ? page : `${page}?${query({ next: path })}`;
}

// /oauth/authorize with what an app asked.
export function authorizePath(asked: Record<string, string | string[] | undefined>): string {
    const once: Record<string, string> = {};
    for (const [name, value] of Object.entries(asked)) {
        if (typeof value === "string") {
            once[name] = value;
        }
    }
    return `${AUTHORIZE_PATH}?${query(once)}`;
}

// URLSearchParams leaves * as it is, and Better Auth refuses an address with one.
function query(params: Record<string, string>): string {
    return new URLSearchParams(params).toString().replaceAll("*", "%2A");
}
