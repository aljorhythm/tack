import { tackNextConnect, withUser } from "../../../request";
import { UserClass } from "../../user/domain";
import { findUserById } from "../../user/persistence";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const prompts = await user.getSearchPrompts();
        res.send({ prompts });
    }),
);

export default handler;
