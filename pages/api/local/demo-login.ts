import type { NextApiRequest, NextApiResponse } from "next";
import { findUser } from "../../../lib/app/user";
import { generateAccessToken } from "../../../lib/identity/token";
import { DEMO_EMAIL, devLoginEnabled } from "../../../lib/identity/demo-login";

// Local exploring only: signs the browser in as the demo user (scripts/demo.mjs) and opens their
// profile, so `tack-explore` needs no login. scripts/with-dev-db.mjs sets TACK_DEV_LOGIN=1 only when
// it starts its own local database; anywhere else, and always on Vercel, this route is a 404.

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!devLoginEnabled(process.env)) {
        res.status(404).end("Page is not found");
        return;
    }
    const user = await findUser({ email: DEMO_EMAIL });
    if (!user) {
        res.status(404).json({ error: "no demo user yet: run tack-seed" });
        return;
    }
    const token = await generateAccessToken(user.toObject().id);
    res.setHeader("Set-Cookie", `token=${token}; Path=/; SameSite=Lax`);
    res.redirect(307, `/profile/${user.toObject().username}`);
}
