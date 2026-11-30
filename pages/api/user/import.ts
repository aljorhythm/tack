import { UserClass } from "./domain";
import { findUserById } from "./persistence";
import { tackNextConnect } from "../../request";
import { InvalidArchiveError } from "../tack/archive";

// Vercel caps request bodies at 4.5mb.
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

const handler = tackNextConnect(findUserById, UserClass).post(async (req, res) => {
    if (!req.user) {
        res.status(401).json({ error: "not logged in" });
        return;
    }
    try {
        res.status(200).json(await req.user.importTacks(req.body));
    } catch (e) {
        if (e instanceof InvalidArchiveError) {
            res.status(400).json({ error: e.message });
            return;
        }
        throw e;
    }
});

export default handler;
