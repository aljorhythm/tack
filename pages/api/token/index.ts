import type { NextApiRequest, NextApiResponse } from "next";
import { isAPIError } from "better-auth/api";
import { auth } from "../../../lib/identity/auth";
import { clientAddress, loginLimits, tooManyTriesMessage } from "../../../lib/identity/login-limit";
import { countLogin, loginSucceeded } from "../../../lib/identity/login-limit-repository";
import { passOnCookies, sessionHeaders } from "../../../lib/web/request";

// Logging in with email and password: sets the session cookie (HttpOnly) for the browser, and
// answers the session token for API clients, which send it in a `token` header. Too many wrong
// passwords are refused for a while (login-limit).
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<TokenResponse | { error: string } | null>,
) {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
        res.status(400).json(null);
        return;
    }
    const headers = sessionHeaders(req);
    const limits = loginLimits(email, clientAddress(headers));
    const retryAfter = await countLogin(limits);
    if (retryAfter !== null) {
        res.setHeader("Retry-After", retryAfter);
        res.status(429).json({ error: tooManyTriesMessage(retryAfter) });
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
        res.status(400).json(null);
        return;
    }
    await loginSucceeded(limits);
    passOnCookies(signedIn, res);
    const { token } = (await signedIn.json()) as { token: string };
    res.status(200).json({ token });
}
