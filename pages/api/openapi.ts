import type { NextApiRequest, NextApiResponse } from "next";
import { buildVersion } from "../../components/app-version";
import { ENDPOINTS } from "../../lib/docs/api";
import { openApi } from "../../lib/docs/reference";

// The API as an OpenAPI document; any website or tool may read it. It only changes with a deploy, so
// Vercel keeps one copy per deployment instead of making it for each request.
export default function handler(_: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=31536000");
    res.status(200).json(openApi(ENDPOINTS, buildVersion.sha ?? "dev"));
}
