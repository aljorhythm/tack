import type { NextApiRequest, NextApiResponse } from "next";
import * as z from "zod";
import { auth } from "../../../lib/identity/auth";
import { googleClient } from "../../../lib/identity/google";
import { passOnCookies, sessionHeaders } from "../../../lib/web/request";

// Starts "Sign in with Google": answers the Google url to go to, and sets the cookie that ties
// Google's answer to this browser.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== "POST" || !googleClient()) {
        res.status(404).json({ error: "no Google sign-in here" });
        return;
    }
    const started = await auth().api.signInSocial({
        body: {
            provider: "google",
            callbackURL: "/",
            newUserCallbackURL: "/login/username",
            errorCallbackURL: "/login",
        },
        headers: sessionHeaders(req),
        asResponse: true,
    });
    passOnCookies(started, res);
    const { url } = z.object({ url: z.string() }).parse(await started.json());
    res.status(200).json({ url });
}
