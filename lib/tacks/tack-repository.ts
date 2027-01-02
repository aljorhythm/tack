import type { Collection, Db, Filter, UpdateFilter, WithId } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";
import * as z from "zod";
import log, { logError } from "../../log";
import { connectToDatabase } from "../shared/mongodb";
import type { PopularTag, Tack } from "./tack";
import { renameTag } from "./tags";

// a tack as stored in MongoDB
export type DbTack = {
    url: string;
    userId: ObjectId;
    _id?: ObjectId;
    tags: Array<string>;
    created_at: Date;
    title: string | null;
    // while it has no title: how often it was asked for since it was saved, and when to ask again
    // (missing: not asked again yet; null: given up)
    title_attempts?: number;
    title_retry_at?: Date | null;
};

let collection: Collection<DbTack> | null;

export async function tacksCollection(): Promise<Collection<DbTack>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    try {
        await db.createCollection<Tack>("tacks");
    } catch (e) {
        log("collection 'tacks' probably exists");
    }
    collection = await db.collection<DbTack>("tacks");
    return collection;
}

// So that no query reads every account's tacks: an account's tacks, newest first (a profile, a search,
// its tags), and who saved when (the admin's analytics, answered from the index alone). Made at
// startup (instrumentation.ts). Without them the answers are the same, only slower, so a failure is
// logged and the app carries on.
export async function createTackIndexes(db: Db): Promise<void> {
    const tacks = db.collection<DbTack>("tacks");
    try {
        await tacks.createIndex({ userId: 1, created_at: -1, _id: -1 });
        await tacks.createIndex({ created_at: 1, userId: 1 });
        await tacks.createIndex({ title: 1, _id: -1 }); // the ones without a title
    } catch (e) {
        logError(`no index on tacks: ${e instanceof MongoServerError ? e.codeName : String(e)}`);
    }
}

export async function createTacks(tacks: DbTack[]): Promise<number> {
    if (tacks.length === 0) {
        return 0;
    }
    const response = await (await tacksCollection()).insertMany(tacks);
    return response.insertedCount;
}

export async function createTack(tack: DbTack): Promise<string | null> {
    const response = await (await tacksCollection()).insertOne(tack);
    return response.insertedId.toString();
}

function convertDbTackToDomainTack(dbTack: WithId<DbTack>): Tack {
    return {
        id: dbTack._id.toString(),
        created_at: dbTack.created_at,
        url: dbTack.url,
        userId: dbTack.userId.toString(),
        tags: dbTack.tags,
        title: dbTack.title,
    };
}

export function convertDomainTackToDbTack(tack: Tack): DbTack {
    return {
        ...(tack.id ? { _id: new ObjectId(tack.id) } : {}),
        created_at: tack.created_at,
        url: tack.url,
        userId: new ObjectId(tack.userId),
        tags: tack.tags,
        title: tack.title,
    };
}

export async function getTack(filter: Filter<DbTack>): Promise<Tack | null> {
    const result = await (await tacksCollection()).findOne(filter);
    return result ? convertDbTackToDomainTack(result) : null;
}

export async function updateTack(
    filter: Filter<DbTack>,
    update: UpdateFilter<DbTack>,
): Promise<number> {
    const result = await (await tacksCollection()).updateOne(filter, update);
    return result.modifiedCount;
}

// The newest tack without a title whose turn it is, as tried once more. It's put off at once, so that
// two servers (during a deploy) don't both ask, and a server that stops halfway loses nothing.
export async function claimTackWithoutTitle(
    now: Date,
): Promise<{ id: string; url: string; attempts: number } | null> {
    const claimed = await (
        await tacksCollection()
    ).findOneAndUpdate(
        {
            title: null,
            $or: [{ title_retry_at: { $exists: false } }, { title_retry_at: { $lte: now } }],
        },
        {
            $inc: { title_attempts: 1 },
            $set: { title_retry_at: new Date(now.getTime() + 5 * 60 * 1000) },
        },
        { sort: { _id: -1 }, returnDocument: "after" },
    );
    return claimed
        ? { id: claimed._id.toString(), url: claimed.url, attempts: claimed.title_attempts ?? 1 }
        : null;
}

export async function setTitle(id: string, title: string): Promise<void> {
    await (
        await tacksCollection()
    ).updateOne(
        { _id: new ObjectId(id), title: null },
        { $set: { title }, $unset: { title_attempts: "", title_retry_at: "" } },
    );
}

// When to ask for its title again; null: never.
export async function retryTitleAt(id: string, at: Date | null): Promise<void> {
    await (
        await tacksCollection()
    ).updateOne({ _id: new ObjectId(id) }, { $set: { title_retry_at: at } });
}

// Renames a tag on all of a user's tacks (merging where a tack has both); returns how many changed.
export async function renameTagByUserId(userId: string, from: string, to: string): Promise<number> {
    const tacks = await tacksCollection();
    const having = await tacks
        .find({ userId: new ObjectId(userId), tags: from }, { projection: { tags: 1 } })
        .toArray();
    if (having.length === 0) {
        return 0;
    }
    const result = await tacks.bulkWrite(
        having.map(({ _id, tags }) => ({
            updateOne: { filter: { _id }, update: { $set: { tags: renameTag(tags, from, to) } } },
        })),
    );
    return result.modifiedCount;
}

export async function getTacksByUserId(userId: string, extendFilter?: Filter<DbTack>) {
    let filterByUserId: Filter<DbTack> = { userId: new ObjectId(userId) };
    let filter = {};
    if (extendFilter) {
        filter = { ...extendFilter, ...filterByUserId };
    } else {
        filter = filterByUserId;
    }

    const results = await (await tacksCollection())
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .map(convertDbTackToDomainTack)
        .toArray();

    return results;
}

export async function deleteTackWithUserId(userId: string, tackId: string): Promise<number> {
    return (
        await (
            await tacksCollection()
        ).deleteOne({ _id: new ObjectId(tackId), userId: new ObjectId(userId) })
    ).deletedCount;
}

export async function countTacksByUserId(userId: string): Promise<number> {
    return (await tacksCollection()).countDocuments({ userId: new ObjectId(userId) });
}

// a row of the tag counts below: the tag is the group's _id
const TAG_COUNT_ROW = z.object({ _id: z.string(), count: z.number() });

export async function groupTagsByUserId(userId: string): Promise<PopularTag[]> {
    const results = await (
        await tacksCollection()
    ).aggregate([
        {
            $match: { userId: { $eq: new ObjectId(userId) } },
        },
        { $unwind: "$tags" },
        {
            $group: {
                _id: "$tags",
                count: { $sum: 1 },
            },
        },
        {
            $sort: {
                count: -1,
            },
        },
    ]);
    const rows = z.array(TAG_COUNT_ROW).parse(await results.toArray());
    return rows.map(({ _id, count }) => ({ tag: _id, count }));
}

export async function findOneById(id: string): Promise<null | Tack> {
    const dbTack = await (await tacksCollection()).findOne({ _id: new ObjectId(id) });
    if (!dbTack) {
        return null;
    }
    return convertDbTackToDomainTack(dbTack);
}

//todo combine all into persistence object

// Every account's tacks saved since then: whose, and when. Nothing else about them.
export async function savesSince(since: Date): Promise<{ userId: string; at: Date }[]> {
    const saved = (await tacksCollection())
        .find({ created_at: { $gte: since } })
        .project<{ userId: ObjectId; created_at: Date }>({ _id: 0, userId: 1, created_at: 1 });
    return (await saved.toArray()).map(({ userId, created_at }) => ({
        userId: userId.toString(),
        at: created_at,
    }));
}
