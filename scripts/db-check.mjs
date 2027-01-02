// A read-only report on prod's database, run from CI (.github/workflows/db-check.yml), never from a
// local machine.
//
//   MONGODB_URI=... node scripts/db-check.mjs
//
// CI logs are public, so it prints only index names, counts, query plans' stages and times: never an id, an email, a username, a
// token or a tack's contents, nor an error's message, which can quote them.

import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) {
    console.error("MONGODB_URI is empty. From CI: is it in Doppler tagpin/prd?");
    process.exit(1);
}

// The first `key` anywhere in an explain's answer, whose shape differs by server version and query.
function find(answer, key) {
    if (answer === null || typeof answer !== "object") {
        return undefined;
    }
    return (
        answer[key] ??
        Object.values(answer)
            .map((value) => find(value, key))
            .find((found) => found !== undefined)
    );
}

// The plan's stages, last one first: "SORT < COLLSCAN" reads every tack, then sorts.
function stages(plan) {
    const inner = plan.inputStages ?? (plan.inputStage ? [plan.inputStage] : []);
    return [plan.stage, ...inner.map(stages)].filter(Boolean).join(" < ");
}

// How the database runs a query, and how long it takes there: three times, as the first may read
// from disk. The answer itself has the query and its values in it, so only these parts are printed.
async function explained(name, cursor) {
    const times = [];
    let answer;
    for (let run = 0; run < 3; run++) {
        answer = await cursor().explain("executionStats");
        times.push(find(answer, "executionTimeMillis"));
    }
    const plan = find(answer, "winningPlan");
    const read = find(answer, "totalDocsExamined");
    console.log(`  ${name}: ${times.join(", ")} ms, ${read} tacks read`);
    console.log(`    ${stages(plan.queryPlan ?? plan)}`);
}

// The queries a profile makes (lib/tacks/tack-repository.ts), for the account with the most tacks,
// and the one the admin's analytics makes.
async function reportSpeed(tacks) {
    const [most] = await tacks
        .aggregate([
            { $group: { _id: "$userId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 1 },
        ])
        .toArray();
    console.log(`\ntacks: ${await tacks.countDocuments()}`);
    if (!most) {
        return;
    }
    const mine = { userId: most._id };
    const countTags = [
        { $match: { userId: { $eq: most._id } } },
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ];
    const tags = await tacks.aggregate(countTags).toArray();
    console.log(`the account with the most: ${most.count} tacks, ${tags.length} different tags`);

    const newestFirst = { created_at: -1, _id: -1 };
    await explained("all its tacks", () => tacks.find(mine).sort(newestFirst));
    await explained("its tags, counted", () => tacks.aggregate(countTags));
    if (tags[0]) {
        const tagged = { tags: tags[0]._id, ...mine };
        await explained("its tacks with its most used tag", () =>
            tacks.find(tagged).sort(newestFirst),
        );
    }
    // the admin's analytics (savesSince)
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const whoAndWhen = { _id: 0, userId: 1, created_at: 1 };
    await explained("who saved in 30 days", () =>
        tacks.find({ created_at: { $gte: since } }).project(whoAndWhen),
    );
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

    await reportSpeed(tacks);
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
