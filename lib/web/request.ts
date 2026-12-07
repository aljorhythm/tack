import type {
    GetServerSideProps,
    GetServerSidePropsContext,
    GetServerSidePropsResult,
    NextApiRequest,
    NextApiResponse,
} from "next";
import type { Middleware } from "next-connect";
import { verifyToken } from "../identity/token";
import type { UserType } from "../accounts/account";
import type { User } from "../app/types";
import nc from "next-connect";
import { logError } from "../../log";
import type { NotLoggedInUser } from "../app/types";
import type { ParsedUrlQuery } from "querystring";

type UserConstructor = new (createFrom: UserType) => User;

export type TackApiRequest = NextApiRequest & {
    user?: User | null;
};

type FindUserById = (id: string) => Promise<User | null>;

export async function getUserFromToken(
    req: TackApiRequest,
    findUserById: FindUserById,
): Promise<User | null> {
    let tokens: string | string[] | null | undefined = req.headers.token;

    if (!tokens) {
        tokens = req.cookies.token;
    }

    const token = Array.isArray(tokens) ? tokens[0] : tokens;

    if (!token) {
        return null;
    }

    let id;
    try {
        id = (await verifyToken(token)).id;
    } catch (e) {
        logError(e);
        return null;
    }
    return await findUserById(id);
}

const attachUserToRequest = function (
    findUserById: FindUserById,
    userConstructor: UserConstructor,
): Middleware<TackApiRequest, NextApiResponse> {
    const fn: Middleware<TackApiRequest, NextApiResponse> = async (
        req: TackApiRequest,
        _: NextApiResponse,
        next: Function,
    ) => {
        req.user = await getUserFromToken(req, findUserById);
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
        const user = await getUserFromToken(context.req as TackApiRequest, findUserById);
        context.user = user;
        if (!context.user) {
            context.notLoggedInUser = new notLoggedInUserConstructor();
        }
        return toJsonProps(await getServerSideProps(context));
    };
    return wrapped;
};

// Page props must be plain JSON: dates (a tack's created_at) become ISO strings, which the
// components turn back into dates. Production builds did this silently; `next dev` rejects Dates.
function toJsonProps<P>(result: GetServerSidePropsResult<P>): GetServerSidePropsResult<P> {
    if ("props" in result && !(result.props instanceof Promise)) {
        return { ...result, props: JSON.parse(JSON.stringify(result.props)) };
    }
    return result;
}

export function tackNextConnect(findUserById: FindUserById, userConstructor: UserConstructor) {
    return nc<TackApiRequest, NextApiResponse>({
        onError: (err, req, res, next) => {
            logError(err.stack);
            res.status(500).end("Something broke!");
        },
        onNoMatch: (req, res) => {
            res.status(404).end("Page is not found");
        },
    }).use(attachUserToRequest(findUserById, userConstructor));
}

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

export function getFirstParamValue(params: ParsedUrlQuery | undefined, key: string): string | null {
    if (!params) {
        return null;
    }
    const values = params[key];

    if (typeof values === "undefined") {
        return null;
    }
    if (Array.isArray(values)) {
        return values[0];
    }

    return values;
}
