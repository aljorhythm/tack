import type { Db, ObjectId } from "mongodb";
import { MongoServerError } from "mongodb";
import log, { logError } from "../../log";
import { movedLegacyAccount } from "./legacy-account";

const DUPLICATE_KEY = 11000;

// Moves every account still in the pre-Better Auth shape (a password on the user, none of Better
// Auth's fields). Runs when the app starts (instrumentation.ts), so prod moves on deploy without
// anyone connecting to it. The user's password stays where it was, for the code from before. Safe
// to run again, and from several instances at once: the credential account is upserted, and a
// user only gets Better Auth's fields (`name` marks it moved) once that account exists.
export async function moveLegacyAccounts(db: Db, now: Date = new Date()): Promise<number> {
    const users = db.collection<{
        _id: ObjectId;
        email: string;
        username: string;
        password?: string;
    }>("users");
    const accounts = db.collection("account");
    let moved = 0;
    for await (const legacy of users.find({
        password: { $exists: true },
        name: { $exists: false },
    })) {
        if (legacy.password === undefined) {
            continue; // the filter finds none of these
        }
        const { account, user } = movedLegacyAccount(
            {
                id: legacy._id.toString(),
                email: legacy.email,
                username: legacy.username,
                password: legacy.password,
                signedUp: legacy._id.getTimestamp(),
            },
            now,
        );
        await accounts.updateOne(
            { userId: legacy._id, providerId: "credential" },
            { $setOnInsert: { ...account, userId: legacy._id } },
            { upsert: true },
        );
        const { email, ...rest } = user;
        await users.updateOne({ _id: legacy._id }, { $set: rest });
        try {
            await users.updateOne({ _id: legacy._id }, { $set: { email } });
        } catch (e) {
            if (!(e instanceof MongoServerError && e.code === DUPLICATE_KEY)) {
                throw e;
            }
            // another account has this email in lowercase: this one can't sign in by email until
            // one of them changes it. The id only: never the email.
            logError(`account ${legacy._id}: its email in lowercase belongs to another account`);
        }
        moved++;
    }
    if (moved > 0) {
        log(`moved ${moved} accounts to Better Auth`);
    }
    return moved;
}
