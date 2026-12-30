import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";
import { tackNextConnect, withUser } from "../../../lib/web/request";
import { InvalidArchiveError } from "../../../lib/tacks/archive";
import { refusal } from "../../../lib/shared/error-message";

// Room for thousands of tacks; Next's own limit is 1mb.
export const config = { api: { bodyParser: { sizeLimit: "4mb" } } };

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser("tacks:write", async (req, res, user) => {
        try {
            res.status(200).json(await user.importTacks(req.body));
        } catch (e) {
            if (e instanceof InvalidArchiveError) {
                res.status(400).json(refusal(e.message));
                return;
            }
            throw e;
        }
    }),
);

export default handler;
