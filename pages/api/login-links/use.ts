import type { NextApiRequest, NextApiResponse } from "next";
import { signInWithLoginCode } from "../../../lib/app/login-link";
import { loginLinkUrl, requestOrigin, tokenCookie } from "../../../lib/web/login-link";

// The "Log in as @username" button on /login/link: uses up the code, sets the same token cookie a
// normal login sets, and goes to the profile. A used or expired code goes back to /login/link, which
// says so.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        res.status(405).end();
        return;
    }
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    const origin = requestOrigin(req.headers);
    const signedIn = await signInWithLoginCode(code);
    if (!signedIn) {
        res.redirect(303, loginLinkUrl("", code));
        return;
    }
    res.setHeader("Set-Cookie", tokenCookie(signedIn.token, origin));
    res.redirect(303, `/profile/${encodeURIComponent(signedIn.username)}`);
}
