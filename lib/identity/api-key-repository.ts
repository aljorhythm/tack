import type { Collection } from "mongodb";
import { ObjectId } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";
import type { ApiKey, NewApiKey, Scope } from "./api-key";
import { MAX_API_KEYS, hashApiKey, newApiKey } from "./api-key";

// An API key as stored in MongoDB: its hash, never the key.
type DbApiKey = {
    _id: ObjectId;
    userId: string;
    name: string;
    scopes: Scope[];
    key_hash: string;
    start: string;
    created_at: Date;
    last_used_at: Date | null;
};

let collection: Collection<DbApiKey> | null = null;

async function apiKeysCollection(): Promise<Collection<DbApiKey>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    const keys = db.collection<DbApiKey>("api_keys");
    await keys.createIndex({ key_hash: 1 }, { unique: true });
    await keys.createIndex({ userId: 1 });
    collection = keys;
    return collection;
}

function listed(key: DbApiKey): ApiKey {
    return {
        id: key._id.toHexString(),
        name: key.name,
        scopes: key.scopes,
        start: key.start,
        createdAt: key.created_at.toISOString(),
        lastUsedAt: key.last_used_at?.toISOString() ?? null,
    };
}

// Makes a key for a user, or null when they already have the most a user can.
export async function createApiKey(
    userId: string,
    { name, scopes }: { name: string; scopes: Scope[] },
    now: Date = new Date(),
): Promise<NewApiKey | null> {
    const keys = await apiKeysCollection();
    if ((await keys.countDocuments({ userId })) >= MAX_API_KEYS) {
        return null;
    }
    const key = newApiKey();
    const stored: DbApiKey = {
        _id: new ObjectId(),
        userId,
        name,
        scopes,
        key_hash: hashApiKey(key),
        start: key.slice(0, 9),
        created_at: now,
        last_used_at: null,
    };
    await keys.insertOne(stored);
    return { ...listed(stored), key };
}

export async function listApiKeys(userId: string): Promise<ApiKey[]> {
    const keys = await apiKeysCollection();
    return (await keys.find({ userId }).sort({ created_at: 1 }).toArray()).map(listed);
}

// Revokes one of a user's keys; false when they have no such key.
export async function revokeApiKey(userId: string, id: string): Promise<boolean> {
    if (!ObjectId.isValid(id)) {
        return false;
    }
    const keys = await apiKeysCollection();
    return (await keys.deleteOne({ _id: new ObjectId(id), userId })).deletedCount > 0;
}

// Revokes every key a user has (Google taking over the account).
export async function revokeApiKeys(userId: string): Promise<void> {
    await (await apiKeysCollection()).deleteMany({ userId });
}

// Who a key acts for and what it may do, noting that it was used; null for no such key.
export async function lookUpApiKey(
    key: string,
    now: Date = new Date(),
): Promise<{ id: string; userId: string; scopes: Scope[] } | null> {
    const keys = await apiKeysCollection();
    const found = await keys.findOneAndUpdate(
        { key_hash: hashApiKey(key) },
        { $set: { last_used_at: now } },
    );
    return found
        ? { id: found._id.toHexString(), userId: found.userId, scopes: found.scopes }
        : null;
}
