// Runs a command against a local MongoDB with no system install.
//
//   node scripts/with-dev-db.mjs next dev -p 3100
//
// If MONGODB_URI is set, it is used as-is. Otherwise a mongod binary is started via
// mongodb-memory-server, with its data kept in .dev-db/ so it survives restarts.
// Delete .dev-db/ to start from an empty database. AUTH_TOKEN_SECRET defaults to a
// dev-only value. FAKE_GOOGLE=1 (tagpin-e2e) turns on "Sign in with Google" against a fake one,
// makes admin@example.com the admin (test-helpers/admin.ts), and turns on the Telegram bot.

import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";

// Kept at 6.0 for now; the mongodb 7 driver supports newer servers, so this can follow prod's Atlas.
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
    // signs session cookies; Better Auth wants at least 32 characters
    AUTH_TOKEN_SECRET: process.env.AUTH_TOKEN_SECRET || "dev-only-secret-not-for-deployments",
};

if (process.env.FAKE_GOOGLE) {
    const fake = new URL("../test-helpers/fake-google.mjs", import.meta.url).href;
    env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --import=${fake}`;
    env.GOOGLE_CLIENT_ID = env.GOOGLE_CLIENT_SECRET = "fake";
    env.ADMIN_EMAIL = "admin@example.com";
    env.TELEGRAM_BOT_TOKEN = "fake"; // the specs play Telegram (test-helpers/telegram.ts)
}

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
