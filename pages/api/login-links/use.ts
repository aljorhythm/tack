import type { NextApiRequest, NextApiResponse } from "next";
import * as z from "zod";
import { isAPIError } from "better-auth/api";
import { auth } from "../../../lib/identity/auth";
import { loginLinkUrl } from "../../../lib/web/login-link";
import { BODY_FIELDS, passOnCookies, sessionHeaders } from "../../../lib/web/request";
import { fromAnotherSite } from "../../../lib/web/another-site";
import { refusal } from "../../../lib/shared/error-message";

// The "Log in as @username" button on /login/link: uses up the code, starts a session (the same
// cookie a normal login sets), and goes to the profile. A used or expired code goes back to
// /login/link, which says so.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        res.status(405).end();
        return;
    }
    // a page on another site can't log you in to an account of its choosing
    if (fromAnotherSite(req.headers)) {
        res.status(403).json(refusal("not from tagpin"));
        return;
    }
    const { code: sent } = BODY_FIELDS.parse(req.body);
    const code = typeof sent === "string" ? sent : "";
    const used = await auth()
        .api.useLoginLink({ body: { code }, headers: sessionHeaders(req), asResponse: true })
        .catch((e: unknown) => {
            if (isAPIError(e)) {
                return null;
            }
            throw e;
        });
    if (!used?.ok) {
        res.redirect(303, loginLinkUrl("", code));
        return;
    }
    passOnCookies(used, res);
    const { username } = z.object({ username: z.string() }).parse(await used.json());
    res.redirect(303, `/profile/${encodeURIComponent(username)}`);
}
