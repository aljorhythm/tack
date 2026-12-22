import { findUserById } from "../../../../lib/app/user";
import { UserClass } from "../../../../lib/app/user";
import { TACK_PATH } from "../../../../lib/docs/api";
import { tackNextConnect, withUser } from "../../../../lib/web/request";
import { ownOrigin } from "../../../../lib/web/own-origin";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser("tacks:read", async (req, res, user) => {
        const { id } = TACK_PATH.parse(req.query);
        res.send({ text: await user.getTackText(id, ownOrigin(req.headers)) });
    }),
);

export default handler;
