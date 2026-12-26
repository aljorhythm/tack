import type { NextApiRequest, NextApiResponse } from "next";
import { serverMetadata } from "../../../lib/identity/connected-app";
import { ownOrigin } from "../../../lib/web/own-origin";

// At /.well-known/oauth-authorization-server (next.config.js): how an app signs in.
export default function handler(req: NextApiRequest, res: NextApiResponse) {
    res.status(200).json(serverMetadata(ownOrigin(req.headers) ?? ""));
}
