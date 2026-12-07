import { findUserById } from "../../../../lib/app/user";
import { UserClass } from "../../../../lib/app/user";
import { tackNextConnect, withUser } from "../../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const { id: tackId } = req.query;
        const text = await user.getTackText(tackId as string);
        res.send({ text });
    }),
);

export default handler;
