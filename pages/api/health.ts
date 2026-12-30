import type { NextApiRequest, NextApiResponse } from "next";
import { connectToDatabase, database } from "../../lib/shared/mongodb";
import { buildVersion, type BuildVersion } from "../../components/app-version";
type Response = {
    mongodb: string;
    database: string; // its name: scripts/pre-deploy.mts checks it's the right one
    sha: BuildVersion["sha"]; // the running commit, where scripts/change-scope.mts looks for it
    version: BuildVersion;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse<Response>) {
    const [mongodb] = await Promise.all([
        (async (): Promise<string> => {
            const { db } = await connectToDatabase();
            const doc = await db.stats();
            return doc && Object.keys(doc).length != 0 ? "OK" : "NOT OK";
        })(),
    ]);
    res.status(200).json({
        mongodb,
        database: database().databaseName,
        sha: buildVersion.sha,
        version: buildVersion,
    });
}
