import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";
import { tackNextConnect, withUser } from "../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser("tacks:read", async (req, res, user) => {
        const archive = await user.exportMyTacks();
        const date = archive.exported_at.slice(0, 10);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="tagpin-export-${archive.username}-${date}.json"`,
        );
        res.status(200).json(archive);
    }),
);

export default handler;
