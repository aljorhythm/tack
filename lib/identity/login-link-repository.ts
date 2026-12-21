import type { Collection } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";
import log from "../../log";
import { hashLoginCode, loginCodeExpiresAt, newLoginCode, userIdIfUsable } from "./login-link";

// a login link's code as stored in MongoDB: never the code itself
type DbLoginLink = {
    code_hash: string;
    userId: string;
    created_at: Date;
    expires_at: Date;
};

let collection: Collection<DbLoginLink> | null = null;

async function loginLinksCollection(): Promise<Collection<DbLoginLink>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    try {
        await db.createCollection<DbLoginLink>("login_links");
    } catch (e) {
        log("collection 'login_links' probably exists");
    }
    const links = db.collection<DbLoginLink>("login_links");
    // MongoDB deletes expired codes by itself (within about a minute); expiry is still checked on use
    await links.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
    await links.createIndex({ code_hash: 1 }, { unique: true });
    collection = links;
    return collection;
}

export async function createLoginCode(
    userId: string,
    now: Date = new Date(),
): Promise<{ code: string; expiresAt: Date }> {
    const code = newLoginCode();
    const expiresAt = loginCodeExpiresAt(now);
    await (
        await loginLinksCollection()
    ).insertOne({
        code_hash: hashLoginCode(code),
        userId,
        created_at: now,
        expires_at: expiresAt,
    });
    return { code, expiresAt };
}

// Who a code would sign in as, without using it up (opening the link only shows a button: link
// previews in chat apps open urls too, and must not use the code). Null if unknown or expired.
export async function findLoginCodeUser(
    code: string,
    now: Date = new Date(),
): Promise<string | null> {
    if (!code) {
        return null;
    }
    const record = await (await loginLinksCollection()).findOne({ code_hash: hashLoginCode(code) });
    return userIdIfUsable(record, now);
}

// Uses up a code: deleting it in the same step makes it single-use even when two browsers race.
// Returns the user it signs in as, or null.
export async function consumeLoginCode(
    code: string,
    now: Date = new Date(),
): Promise<string | null> {
    if (!code) {
        return null;
    }
    const record = await (
        await loginLinksCollection()
    ).findOneAndDelete({ code_hash: hashLoginCode(code) });
    return userIdIfUsable(record, now);
}

// Ends every login link a user has made: none of them signs anyone in any more.
export async function endLoginCodes(userId: string): Promise<void> {
    await (await loginLinksCollection()).deleteMany({ userId });
}
