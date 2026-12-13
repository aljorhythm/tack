import type { Db } from "mongodb";
import { MongoClient } from "mongodb";
import log, { maskEveryFour } from "../../log";

const MONGODB_DB = "tack";

let cachedClient: MongoClient | null = null;

// The app's one client, made without connecting: the driver connects on the first operation.
// Better Auth needs the database when it's set up, before anything has been awaited.
export function mongoClient(): MongoClient {
    if (!cachedClient) {
        const uri = process.env.MONGODB_URI || "";
        if (!uri) {
            throw new Error("Define the MONGODB_URI environmental variable");
        }
        log("MONGODB_URI:", maskEveryFour(uri));
        cachedClient = new MongoClient(uri);
    }
    return cachedClient;
}

export function database(): Db {
    return mongoClient().db(MONGODB_DB);
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
    const client = mongoClient();
    await client.connect();
    return { client, db: database() };
}
