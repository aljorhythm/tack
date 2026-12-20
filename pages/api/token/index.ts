import type { NextApiRequest, NextApiResponse } from "next";
import * as z from "zod";
import { isAPIError } from "better-auth/api";
import { auth } from "../../../lib/identity/auth";
import { passOnCookies, sessionHeaders } from "../../../lib/web/request";

// Logging in with email and password: sets the session cookie (HttpOnly) for the browser, and
// answers the session token for API clients, which send it in a `token` header.
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<TokenResponse | null>,
) {
    const { email, password } = req.body ?? {};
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
    const { token } = z.object({ token: z.string() }).parse(await signedIn.json());
    res.status(200).json({ token });
}
