import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { OAuthRefusedError } from "../identity/connected-app";

// An endpoint an app calls to sign in: POST only, never kept, and refusing in OAuth's own words
// (RFC 6749, 5.2), which apps know, not tack's.
export function oauthEndpoint(
    answer: (req: NextApiRequest, res: NextApiResponse) => Promise<void>,
): NextApiHandler {
    return async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        try {
            if (req.method !== "POST") {
                throw new OAuthRefusedError("invalid_request", "POST it");
            }
            await answer(req, res);
        } catch (e) {
            if (!(e instanceof OAuthRefusedError)) {
                throw e;
            }
            res.status(400).json({ error: e.code, error_description: e.message });
        }
    };
}
