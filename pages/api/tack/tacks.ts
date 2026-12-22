import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser("tacks:read", async (req, res, user) => {
        let { query } = req.query;
        query = Array.isArray(query) ? query.join(" ") : query;
        const result = await user.getMyTacks(query);
        res.send(result);
    }),
);

export default handler;
