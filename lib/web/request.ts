import type {
    GetServerSideProps,
    GetServerSidePropsContext,
    NextApiRequest,
    NextApiResponse,
} from "next";
import type { Middleware, NextHandler } from "next-connect";
import { sessionUserId } from "../identity/auth";
import type { Access, Need, Scope } from "../identity/api-key";
import { allows, isApiKey, isAppToken } from "../identity/api-key";
import { lookUpApiKey } from "../identity/api-key-repository";
import { isKeyToken, tokenSecretFrom, verifyKeyToken } from "../identity/key-token";
import type { UserType } from "../accounts/account";
import type { User } from "../app/types";
import nc from "next-connect";
import * as z from "zod";
import { logError } from "../../log";
import type { NotLoggedInUser } from "../app/types";
import { firstIssue, refusal } from "../shared/error-message";

type UserConstructor = new (createFrom: UserType) => User;

export type TackApiRequest = NextApiRequest & {
    user?: User | null;
    // what the request may do: everything for a session, its scopes for an API key
    access?: Access | undefined;
};

type FindUserById = (id: string) => Promise<User | null>;

// The request's headers as Better Auth reads them. tack's API takes a session token in a `token`
// header too (tagpin-open, the API tests): it goes on as a bearer token, ahead of any cookie.
export function sessionHeaders(req: { headers: TackApiRequest["headers"] }): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
        if (value !== undefined) {
            headers.set(name, Array.isArray(value) ? value.join(", ") : value);
        }
    }
    const token = req.headers.token;
    if (token) {
        headers.set("authorization", `Bearer ${Array.isArray(token) ? token[0] : token}`);
    }
    return headers;
}

export async function getSessionUser(
    req: { headers: TackApiRequest["headers"] },
    findUserById: FindUserById,
): Promise<User | null> {
    let id;
    try {
        id = await sessionUserId(sessionHeaders(req));
    } catch (e) {
        logError(e);
        return null;
    }
    return id ? await findUserById(id) : null;
}

// The token a request sends, in the token header or as a bearer; "" without one.
export function bearerOf(req: { headers: TackApiRequest["headers"] }): string {
    return (
        sessionHeaders(req)
            .get("authorization")
            ?.replace(/^Bearer /, "") ?? ""
    );
}

// Who an API request acts for, and what it may do. An API key (tack_…, in the token header or as a
// bearer) acts for its owner with its scopes, looked up; a token from one (tackt_…) the same,
// checked by its signature alone. Anything else is a session, which can do everything. An unknown
// key or a bad token is nobody, not a session. So is a connected app's token (tacka_…), except where
// apps are let in: /api/mcp.
export async function getRequestUser(
    req: { headers: TackApiRequest["headers"] },
    findUserById: FindUserById,
    { apps = false }: { apps?: boolean } = {},
): Promise<{ user: User; access: Access } | null> {
    const bearer = bearerOf(req);
    if (isKeyToken(bearer)) {
        const claims = verifyKeyToken(bearer, tokenSecretFrom(), new Date());
        const user = claims ? await findUserById(claims.sub) : null;
        return user && claims ? { user, access: claims.scp } : null;
    }
    if (isAppToken(bearer) && !apps) {
        return null;
    }
    if (isApiKey(bearer) || isAppToken(bearer)) {
        const key = await lookUpApiKey(bearer);
        const user = key ? await findUserById(key.userId) : null;
        return user && key ? { user, access: key.scopes } : null;
    }
    const user = await getSessionUser(req, findUserById);
    return user ? { user, access: "session" } : null;
}

const attachUserToRequest = function (
    findUserById: FindUserById,
    userConstructor: UserConstructor,
    options?: { apps: boolean },
): Middleware<TackApiRequest, NextApiResponse> {
    const fn: Middleware<TackApiRequest, NextApiResponse> = async (
        req: TackApiRequest,
        _: NextApiResponse,
        next: NextHandler,
    ) => {
        const found = await getRequestUser(req, findUserById, options);
        req.user = found?.user ?? null;
        req.access = found?.access;
        next();
    };
    return fn;
};

export default attachUserToRequest;

export type TackServerSidePropsContext = GetServerSidePropsContext & {
    user?: User | null;
    notLoggedInUser?: NotLoggedInUser | null;
};

export const getTackServerSideProps = function (
    getServerSideProps: GetServerSideProps,
    findUserById: FindUserById,
    notLoggedInUserConstructor: new () => NotLoggedInUser,
): GetServerSideProps {
    const wrapped: GetServerSideProps = async function (context: TackServerSidePropsContext) {
        const user = await getSessionUser(context.req, findUserById);
        if (user?.usernamePending) {
            return { redirect: { destination: "/login/username", permanent: false } };
        }
        context.user = user;
        if (!context.user) {
            context.notLoggedInUser = new notLoggedInUserConstructor();
        }
        return toJsonProps(await getServerSideProps(context));
    };
    return wrapped;
};

type PropsResult = Awaited<ReturnType<GetServerSideProps>>;

// Page props must be plain JSON: dates (a tack's created_at) become ISO strings, which the
// components turn back into dates. Production builds did this silently; `next dev` rejects Dates.
function toJsonProps(result: PropsResult): PropsResult {
    if ("props" in result && !(result.props instanceof Promise)) {
        const props = z.record(z.string(), z.unknown());
        return { ...result, props: props.parse(JSON.parse(JSON.stringify(result.props))) };
    }
    return result;
}

// `apps`: connected apps are let in too, not only sessions and API keys.
export function tackNextConnect(
    findUserById: FindUserById,
    userConstructor: UserConstructor,
    options?: { apps: boolean },
) {
    return nc<TackApiRequest, NextApiResponse>({
        // Handlers parse their requests with the schemas that document them (lib/docs/api.ts):
        // one that isn't what its schema says is a 400 that says what's wrong.
        onError: (err: unknown, req, res, next) => {
            if (err instanceof z.ZodError) {
                res.status(400).json(refusal(reason(err)));
                return;
            }
            logError(err); // its stack, for an Error
            res.status(500).end("Something broke!");
        },
        onNoMatch: noSuchEndpoint,
    }).use(attachUserToRequest(findUserById, userConstructor, options));
}

// An address or a method the API doesn't have. The query stays out of the answer.
export function noSuchEndpoint(req: NextApiRequest, res: NextApiResponse): void {
    const [path] = (req.url ?? "").split("?");
    res.status(404).json(refusal(`no such endpoint: ${req.method} ${path}`));
}

function reason(err: z.ZodError): string {
    const { path, message } = firstIssue(err);
    return path.length > 0 ? `${path.join(".")}: ${message}` : "send a JSON object";
}

// A request body's fields, none of them trusted yet: a body that isn't an object has none.
export const BODY_FIELDS = z.record(z.string(), z.unknown()).catch({});

// Wraps a handler that needs a logged-in user and says what it needs: a scope (an API key with it
// may call it), a list of scopes (a key with any of them may) or "session" (never a key: login
// links, the username). 401 without a user; 403 when the request can't do what the handler needs.
export function withUser(
    need: Need | Scope[],
    handler: (req: TackApiRequest, res: NextApiResponse, user: User) => Promise<void>,
) {
    return async (req: TackApiRequest, res: NextApiResponse) => {
        if (!req.user) {
            res.status(401).json(refusal("not logged in"));
            return;
        }
        const access = req.access ?? [];
        const needs = Array.isArray(need) ? need : [need];
        if (!needs.some((one) => allows(access, one))) {
            const error =
                need === "session"
                    ? "an API key can't do this"
                    : `this key can't ${needs.join(" or ")}`;
            res.status(403).json(refusal(error));
            return;
        }
        await handler(req, res, req.user);
    };
}

// Copies the cookies a Better Auth response sets (the session) onto a Next API response.
export function passOnCookies(
    from: { headers: Pick<Headers, "getSetCookie"> },
    res: Pick<NextApiResponse, "setHeader">,
): void {
    const cookies = from.headers.getSetCookie();
    if (cookies.length > 0) {
        res.setHeader("Set-Cookie", cookies);
    }
}
