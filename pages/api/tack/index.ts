import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";
import { TACK_INPUT } from "../../../lib/docs/api";
import { ownOrigin } from "../../../lib/web/own-origin";

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser("tacks:write", async (req, res, user) => {
        res.send(await user.addTack(TACK_INPUT.parse(req.body), ownOrigin(req.headers)));
    }),
);

export default handler;
