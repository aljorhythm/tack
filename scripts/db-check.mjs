// A read-only report on prod's database, run from CI (.github/workflows/db-check.yml), never from a
// local machine.
//
//   MONGODB_URI=... node scripts/db-check.mjs
//
// CI logs are public, so it prints only index names and counts: never an id, an email, a username, a
// token or a tack's contents, nor an error's message, which can quote them.

import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
    console.error(
        "MONGODB_URI is empty. From CI: Vercel doesn't hand out a variable marked Sensitive, so it can't be pulled.",
    );
    process.exit(1);
}

async function report(db) {
    const users = db.collection("users");
    const tacks = db.collection("tacks");
    for (const collection of [users, tacks]) {
        console.log(`\nindexes on ${collection.collectionName}:`);
        for (const index of await collection.indexes()) {
            console.log(`  ${index.name}${index.unique ? " (unique)" : ""}`);
        }
    }

    console.log(`\naccounts: ${await users.countDocuments()}`);
    for (const field of ["email", "username"]) {
        const shared = await users
            .aggregate([
                { $group: { _id: `$${field}`, accounts: { $push: "$_id" } } },
                { $match: { "accounts.1": { $exists: true } } },
            ])
            .toArray();
        const ids = shared.flatMap(({ accounts }) => accounts);
        const withTacks = await tacks.distinct("userId", { userId: { $in: ids } });
        console.log(
            `${field}s shared by more than one account: ${shared.length}` +
                ` (${ids.length} accounts, ${withTacks.length} of them with tacks)`,
        );
    }

    console.log(`\ntacks with an empty tag: ${await tacks.countDocuments({ tags: "" })}`);
}

let client;
try {
    client = new MongoClient(uri, { readPreference: "secondaryPreferred" });
    await report(client.db("tack"));
} catch (e) {
    console.error(`the check failed: ${e.codeName ?? e.name}`);
    process.exitCode = 1;
} finally {
    await client?.close();
}
