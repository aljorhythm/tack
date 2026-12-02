import { UserClass } from "./domain";
import { findUserById } from "./persistence";
import { tackNextConnect, withUser } from "../../request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const archive = await user.exportMyTacks();
        const date = archive.exported_at.slice(0, 10);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="tack-export-${archive.username}-${date}.json"`,
        );
        res.status(200).json(archive);
    }),
);

export default handler;
