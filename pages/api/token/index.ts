import type { NextApiRequest, NextApiResponse } from "next";
import { isAPIError } from "better-auth/api";
import { TOKEN_RESPONSE } from "../../../lib/accounts/account";
import type { TokenResponse } from "../../../lib/accounts/account";
import { auth } from "../../../lib/identity/auth";
import { clientAddress, loginLimits, tooManyTriesMessage } from "../../../lib/identity/login-limit";
import { countLogin, loginSucceeded } from "../../../lib/identity/login-limit-repository";
import { BODY_FIELDS, passOnCookies, sessionHeaders } from "../../../lib/web/request";
import { fromAnotherSite } from "../../../lib/web/another-site";
import { refusal } from "../../../lib/shared/error-message";

// Logging in with email and password: sets the session cookie (HttpOnly) for the browser, and
// answers the session token for API clients, which send it in a `token` header. Too many wrong
// passwords are refused for a while (login-limit).
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<TokenResponse | ReturnType<typeof refusal>>,
) {
    // a page on another site can't log you in to an account of its choosing
    if (fromAnotherSite(req.headers)) {
        res.status(403).json(refusal("not from tagpin"));
        return;
    }
    const { email, password } = BODY_FIELDS.parse(req.body);
    if (typeof email !== "string" || typeof password !== "string") {
        res.status(400).json(refusal("Login unsuccessful"));
        return;
    }
    const headers = sessionHeaders(req);
    const limits = loginLimits(email, clientAddress(headers));
    const retryAfter = await countLogin(limits);
    if (retryAfter !== null) {
        res.setHeader("Retry-After", retryAfter);
        res.status(429).json(refusal(tooManyTriesMessage(retryAfter)));
        return;
    }
    const signedIn = await auth()
        .api.signInEmail({
            body: { email, password },
            headers,
            asResponse: true,
        })
        .catch((e: unknown) => {
            if (isAPIError(e)) {
                return null; // a refused login (unknown email, wrong password)
            }
            throw e;
        });
    if (!signedIn?.ok) {
        res.status(400).json(refusal("Login unsuccessful"));
        return;
    }
    await loginSucceeded(limits);
    passOnCookies(signedIn, res);
    const { token } = TOKEN_RESPONSE.parse(await signedIn.json());
    res.status(200).json({ token });
}
