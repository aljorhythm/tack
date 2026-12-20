import type { Db } from "mongodb";
import { MongoClient } from "mongodb";
import { attachDatabasePool } from "@vercel/functions";
import log, { maskEveryFour } from "../../log";
import { databaseName } from "./database-name";

let cachedClient: MongoClient | null = null;

// On Vercel every function instance has its own client, and the Atlas M0 cluster takes 500
// connections in all, so each instance keeps few, and closes them when idle: a burst of requests
// (the browser tests against a preview) starts many instances, which otherwise hold their
// connections until Vercel shuts them down.
const POOL = { maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 10_000 };

// The app's one client, made without connecting: the driver connects on the first operation.
// Better Auth needs the database when it's set up, before anything has been awaited.
export function mongoClient(): MongoClient {
    if (!cachedClient) {
        const uri = process.env.MONGODB_URI || "";
        if (!uri) {
            throw new Error("Define the MONGODB_URI environmental variable");
        }
        log("MONGODB_URI:", maskEveryFour(uri));
        cachedClient = new MongoClient(uri, POOL);
        // closes idle connections before Vercel suspends the instance (Fluid compute); does
        // nothing elsewhere
        attachDatabasePool(cachedClient);
    }
    return cachedClient;
}

export function database(): Db {
    return mongoClient().db(databaseName(process.env.VERCEL_ENV));
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
    const client = mongoClient();
    await client.connect();
    return { client, db: database() };
}
