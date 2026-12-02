import { findUserById } from "../../user/persistence";
import { UserClass } from "../../user/domain";
import { tackNextConnect, withUser } from "../../../request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const { id: tackId } = req.query;
        const text = await user.getTackText(tackId as string);
        res.send({ text });
    }),
);

export default handler;
