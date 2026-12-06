// Runs a command against a local MongoDB with no system install.
//
//   node scripts/with-dev-db.mjs next dev -p 3100
//
// If MONGODB_URI is set, it is used as-is. Otherwise a mongod binary is started via
// mongodb-memory-server, with its data kept in .dev-db/ so it survives restarts.
// Delete .dev-db/ to start from an empty database. AUTH_TOKEN_SECRET defaults to a
// dev-only value.

import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";

// The app's mongodb@4.8 driver supports servers up to 6.0.
const MONGO_VERSION = "6.0.14";
const DB_PATH = ".dev-db";

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
    console.error("usage: node scripts/with-dev-db.mjs <command> [args...]");
    process.exit(2);
}

let mongo;
let uri = process.env.MONGODB_URI;

if (!uri) {
    mkdirSync(DB_PATH, { recursive: true });
    mongo = await MongoMemoryServer.create({
        binary: { version: MONGO_VERSION },
        instance: { dbPath: DB_PATH, storageEngine: "wiredTiger" },
    });
    uri = mongo.getUri();
    console.log(`with-dev-db: mongod ${MONGO_VERSION} at ${uri} (data in ${DB_PATH}/)`);
}

const env = {
    ...process.env,
    PATH: `node_modules/.bin:${process.env.PATH}`,
    MONGODB_URI: uri,
    AUTH_TOKEN_SECRET: process.env.AUTH_TOKEN_SECRET || "dev-only-secret",
    // our own throwaway database: allow /api/local/demo-login (never set with a real MONGODB_URI)
    ...(mongo ? { TACK_DEV_LOGIN: "1" } : {}),
};

const child = spawn(cmd, args, { env, stdio: "inherit" });

let stopping = false;
async function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    child.kill("SIGTERM");
    if (mongo) await mongo.stop({ doCleanup: false });
    process.exit(code);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
child.on("exit", (code) => stop(code ?? 0));
