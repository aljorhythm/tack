// A read-only report on a tack database, for checking prod or a preview from CI
// (.github/workflows/db-check.yml), never from a local machine.
//
//   MONGODB_URI=... node scripts/db-check.mjs
//
// Prints the indexes on users and tacks, which emails and usernames more than one account shares
// (as counts and account ids), and how many tacks have an empty tag. Never an email, a username, a
// token or a tack's contents. It only reads.

import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
    console.error(
        "MONGODB_URI is empty. From CI: Vercel doesn't hand out a variable marked Sensitive, so it can't be pulled.",
    );
    process.exit(1);
}

const client = new MongoClient(uri, { readPreference: "secondaryPreferred" });
try {
    const db = client.db("tack");

    const collections = (await db.listCollections({}, { nameOnly: true }).toArray()).map(
        (c) => c.name,
    );
    for (const name of ["users", "tacks"]) {
        if (!collections.includes(name)) {
            console.log(`\nno ${name} collection`);
            continue;
        }
        console.log(`\nindexes on ${name}:`);
        for (const index of await db.collection(name).indexes()) {
            console.log(
                `  ${index.name} ${JSON.stringify(index.key)}${index.unique ? " unique" : ""}`,
            );
        }
    }

    const users = db.collection("users");
    console.log(`\naccounts: ${await users.countDocuments()}`);
    for (const field of ["email", "username"]) {
        const shared = await users
            .aggregate([
                { $group: { _id: `$${field}`, count: { $sum: 1 }, ids: { $push: "$_id" } } },
                { $match: { count: { $gt: 1 } } },
                // the shared value stays in the database: only the ids are printed
                { $project: { _id: 0, count: 1, ids: 1 } },
            ])
            .toArray();
        console.log(`${field}s shared by more than one account: ${shared.length}`);
        for (const { count, ids } of shared) {
            console.log(`  ${count} accounts: ${ids.join(" ")}`);
        }
    }

    console.log(
        `\ntacks with an empty tag: ${await db.collection("tacks").countDocuments({ tags: "" })}`,
    );
} finally {
    await client.close();
}
