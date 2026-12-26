import type { NextApiRequest, NextApiResponse } from "next";
import { resourceMetadata } from "../../../lib/identity/connected-app";
import { ownOrigin } from "../../../lib/web/own-origin";

// At /.well-known/oauth-protected-resource (next.config.js): /api/mcp, and who gives tokens for it.
export default function handler(req: NextApiRequest, res: NextApiResponse) {
    res.status(200).json(resourceMetadata(ownOrigin(req.headers) ?? ""));
}
