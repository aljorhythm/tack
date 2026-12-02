import { UserClass } from "./domain";
import { findUserById } from "./persistence";
import { tackNextConnect, withUser } from "../../request";
import { InvalidArchiveError } from "../tack/archive";

// Vercel caps request bodies at 4.5mb.
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser(async (req, res, user) => {
        try {
            res.status(200).json(await user.importTacks(req.body));
        } catch (e) {
            if (e instanceof InvalidArchiveError) {
                res.status(400).json({ error: e.message });
                return;
            }
            throw e;
        }
    }),
);

export default handler;
