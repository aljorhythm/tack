import type { NextApiRequest, NextApiResponse } from "next";
import { isAPIError } from "better-auth/api";
import { TOKEN_RESPONSE } from "../../../lib/accounts/account";
import type { TokenResponse } from "../../../lib/accounts/account";
import { auth } from "../../../lib/identity/auth";
import { BODY_FIELDS, passOnCookies, sessionHeaders } from "../../../lib/web/request";
import { fromAnotherSite } from "../../../lib/web/another-site";

// Logging in with email and password: sets the session cookie (HttpOnly) for the browser, and
// answers the session token for API clients, which send it in a `token` header.
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<TokenResponse | { error: string } | null>,
) {
    // a page on another site can't log you in to an account of its choosing
    if (fromAnotherSite(req.headers)) {
        res.status(403).json({ error: "not from tack" });
        return;
    }
    const { email, password } = BODY_FIELDS.parse(req.body);
    if (typeof email !== "string" || typeof password !== "string") {
        res.status(400).json(null);
        return;
    }
    const signedIn = await auth()
        .api.signInEmail({
            body: { email, password },
            headers: sessionHeaders(req),
            asResponse: true,
        })
        .catch((e: unknown) => {
            if (isAPIError(e)) {
                return null; // a refused login (unknown email, wrong password)
            }
            throw e;
        });
    if (!signedIn?.ok) {
        res.status(400).json(null);
        return;
    }
    passOnCookies(signedIn, res);
    const { token } = TOKEN_RESPONSE.parse(await signedIn.json());
    res.status(200).json({ token });
}
