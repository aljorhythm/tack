import type { Collection } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";
import type { LoginLimit } from "./login-limit";
import { LOGIN_LIMIT_WINDOW_MS, retryAfterSeconds } from "./login-limit";

// The counts are in MongoDB, not in memory: on Vercel each server instance has its own memory.
type DbLoginAttempts = { _id: string; count: number; expires_at: Date };

let collection: Collection<DbLoginAttempts> | null = null;

async function loginAttemptsCollection(): Promise<Collection<DbLoginAttempts>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    const attempts = db.collection<DbLoginAttempts>("login_attempts");
    // MongoDB deletes finished counts by itself (within about a minute); countLogin checks the time too
    await attempts.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
    collection = attempts;
    return collection;
}

// Counts a login before its password is checked, in one step, so a burst at the same time can't get
// past the limit. Answers the seconds to wait when it's refused, or null. One that then succeeds is
// taken off again (loginSucceeded).
export async function countLogin(limits: LoginLimit[], now = new Date()): Promise<number | null> {
    const attempts = await loginAttemptsCollection();
    const expires = new Date(now.getTime() + LOGIN_LIMIT_WINDOW_MS);
    const running = { $gt: ["$expires_at", now] };
    const counts = await Promise.all(
        limits.map(async ({ key, max }) => {
            const counted = await attempts.findOneAndUpdate(
                { _id: key },
                [
                    {
                        $set: {
                            count: { $cond: [running, { $add: ["$count", 1] }, 1] },
                            expires_at: { $cond: [running, "$expires_at", expires] },
                        },
                    },
                ],
                { upsert: true, returnDocument: "after" },
            );
            if (!counted) {
                throw new Error("a login wasn't counted"); // an upsert always answers its document
            }
            return { count: counted.count, expires_at: counted.expires_at, max };
        }),
    );
    return retryAfterSeconds(counts, now);
}

// The right password: the account's count starts again, and the address's loses this login only
// (else logging in to your own account would clear your tries at others).
export async function loginSucceeded([account, address]: [LoginLimit, LoginLimit]): Promise<void> {
    const attempts = await loginAttemptsCollection();
    await Promise.all([
        attempts.deleteOne({ _id: account.key }),
        attempts.updateOne({ _id: address.key, count: { $gt: 0 } }, { $inc: { count: -1 } }),
    ]);
}
