import type { Db } from "mongodb";
import { MongoClient } from "mongodb";
import { databaseName } from "./database-name";
import { hostedAs } from "./hosted-as";

let cachedClient: MongoClient | null = null;

// The Atlas M0 cluster takes 500 connections in all. tack is one server, two while a deploy switches
// over, and lets go of a connection it hasn't used for a while.
const POOL = { maxPoolSize: 20, minPoolSize: 0, maxIdleTimeMS: 10_000 };

// The app's one client, made without connecting: the driver connects on the first operation.
// Better Auth needs the database when it's set up, before anything has been awaited.
export function mongoClient(): MongoClient {
    if (!cachedClient) {
        const uri = process.env.MONGODB_URI || "";
        if (!uri) {
            throw new Error("Define the MONGODB_URI environmental variable");
        }
        cachedClient = new MongoClient(uri, POOL);
    }
    return cachedClient;
}

export function database(): Db {
    return mongoClient().db(databaseName(hostedAs()));
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
    const client = mongoClient();
    await client.connect();
    return { client, db: database() };
}
