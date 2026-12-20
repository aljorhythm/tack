import { findUserById } from "../../../../lib/app/user";
import { UserClass } from "../../../../lib/app/user";
import { TACK_PATH } from "../../../../lib/docs/api";
import { tackNextConnect, withUser } from "../../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const { id } = TACK_PATH.parse(req.query);
        res.send({ text: await user.getTackText(id) });
    }),
);

export default handler;
