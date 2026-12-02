import { tackNextConnect, withUser } from "../../request";
import { UserClass } from "../user/domain";
import { findUserById } from "../user/persistence";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        let { query } = req.query;
        query = Array.isArray(query) ? query.join(" ") : query;
        const result = await user.getMyTacks(query);
        res.send(result);
    }),
);

export default handler;
