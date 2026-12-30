import type { Collection } from "mongodb";
import { randomBytes } from "crypto";
import { connectToDatabase } from "../shared/mongodb";
import { hashApiKey } from "./api-key";
import type { Authorization } from "./connected-app";

// The codes that sign an app in (lib/identity/connected-app.ts), as stored in MongoDB: never the
// code itself. Not in memory: a deploy replaces the server, and the next request reaches the new one.
// A code lives ten minutes at most, and is used once.
const CODE_TTL_MS = 10 * 60 * 1000;

type DbAuthorization = Authorization & { code_hash: string };

let collection: Collection<DbAuthorization> | null = null;

async function codesCollection(): Promise<Collection<DbAuthorization>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    const codes = db.collection<DbAuthorization>("authorization_codes");
    // MongoDB deletes expired codes by itself; expiry is still checked on use
    await codes.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await codes.createIndex({ code_hash: 1 }, { unique: true });
    collection = codes;
    return collection;
}

export async function createAuthorizationCode(
    authorization: Omit<Authorization, "expiresAt">,
    now: Date = new Date(),
): Promise<string> {
    const code = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + CODE_TTL_MS);
    await (
        await codesCollection()
    ).insertOne({ ...authorization, expiresAt, code_hash: hashApiKey(code) });
    return code;
}

// Uses a code up, right or wrong: found and deleted in one step, so it works once.
export async function consumeAuthorizationCode(code: string): Promise<Authorization | null> {
    return await (await codesCollection()).findOneAndDelete({ code_hash: hashApiKey(code) });
}

// Ends the codes a user's apps haven't used yet (Google taking over the account).
export async function endAuthorizationCodes(userId: string): Promise<void> {
    await (await codesCollection()).deleteMany({ userId });
}
