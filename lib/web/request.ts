import type {
    GetServerSideProps,
    GetServerSidePropsContext,
    NextApiRequest,
    NextApiResponse,
} from "next";
import type { Middleware, NextHandler } from "next-connect";
import { sessionUserId } from "../identity/auth";
import type { UserType } from "../accounts/account";
import type { User } from "../app/types";
import nc from "next-connect";
import * as z from "zod";
import { logError } from "../../log";
import type { NotLoggedInUser } from "../app/types";

type UserConstructor = new (createFrom: UserType) => User;

export type TackApiRequest = NextApiRequest & {
    user?: User | null;
};

type FindUserById = (id: string) => Promise<User | null>;

// The request's headers as Better Auth reads them. tack's API takes a session token in a `token`
// header too (tack-open, the API tests): it goes on as a bearer token, ahead of any cookie.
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

const attachUserToRequest = function (
    findUserById: FindUserById,
    userConstructor: UserConstructor,
): Middleware<TackApiRequest, NextApiResponse> {
    const fn: Middleware<TackApiRequest, NextApiResponse> = async (
        req: TackApiRequest,
        _: NextApiResponse,
        next: NextHandler,
    ) => {
        req.user = await getSessionUser(req, findUserById);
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

export function tackNextConnect(findUserById: FindUserById, userConstructor: UserConstructor) {
    return nc<TackApiRequest, NextApiResponse>({
        // Handlers parse their requests with the schemas that document them (lib/docs/api.ts):
        // one that isn't what its schema says is a 400 that says what's wrong.
        onError: (err: unknown, req, res, next) => {
            if (err instanceof z.ZodError) {
                res.status(400).json({ error: reason(err) });
                return;
            }
            logError(err); // its stack, for an Error
            res.status(500).end("Something broke!");
        },
        onNoMatch: (req, res) => {
            res.status(404).end("Page is not found");
        },
    }).use(attachUserToRequest(findUserById, userConstructor));
}

function reason(err: z.ZodError): string {
    const [{ path, message }] = err.issues;
    return path.length > 0 ? `${path.join(".")}: ${message}` : "send a JSON object";
}

// A request body's fields, none of them trusted yet: a body that isn't an object has none.
export const BODY_FIELDS = z.record(z.string(), z.unknown()).catch({});

// Wraps a handler that needs a logged-in user: answers 401 when there is none.
export function withUser(
    handler: (req: TackApiRequest, res: NextApiResponse, user: User) => Promise<void>,
) {
    return async (req: TackApiRequest, res: NextApiResponse) => {
        if (!req.user) {
            res.status(401).json({ error: "not logged in" });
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
