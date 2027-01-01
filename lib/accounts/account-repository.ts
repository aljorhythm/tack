import type { Collection, Db, Filter, WithId } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";

import { auth } from "../identity/auth";
import log, { logError } from "../../log";
import type { UserType } from "./account";
import { AccountTakenError, EMAIL_TAKEN, USERNAME_TAKEN } from "./account";
import { signUpErrors } from "./sign-up";
import { hasUniqueIndex } from "./unique-index";

// an account as stored in MongoDB
export type DbUser = {
    _id?: ObjectId;
    email: string;
    username: string;
    displayUsername?: string;
    usernamePending?: boolean | null;
    // Better Auth's: whether Google has proved the email, and when the account was made
    emailVerified?: boolean;
    createdAt?: Date;
};

let collection: Collection<DbUser> | null;

type CreateAccountRequest = {
    email: string;
    password: string;
    username: string;
};

export async function usersCollection(): Promise<Collection<DbUser>> {
    if (collection) {
        return collection;
    }
    const { db } = await connectToDatabase();
    try {
        await db.createCollection<DbUser>("users");
    } catch (e) {
        log("collection 'users' probably exists");
    }
    const users = db.collection<DbUser>("users");
    await createAccountIndexes(db);
    collection = users;
    return collection;
}

// Unique indexes make sure no two accounts share an email or a username, even when two sign-ups
// at the same time both pass sign-up's check. MongoDB can't build one while accounts already share
// that field: then it's logged and the app carries on without it (sign-up's check still applies),
// and the next start tries again once the duplicates are gone. It also refuses a second index like one
// that's there under another name: Better Auth makes its own on email, which does as well. Made at startup
// (instrumentation.ts), since Better Auth writes accounts without going through usersCollection().
export async function createAccountIndexes(db: Db): Promise<void> {
    const users = db.collection<DbUser>("users");
    for (const field of ["email", "username"]) {
        try {
            await users.createIndex({ [field]: 1 }, { unique: true });
        } catch (e) {
            if (hasUniqueIndex(await users.indexes().catch(() => []), field)) {
                continue;
            }
            // the code name only: the message quotes the duplicate email or username
            const reason = e instanceof MongoServerError ? e.codeName : String(e);
            logError(
                `no unique index on users.${field}: accounts may already share one (${reason})`,
            );
        }
    }
}

function toAccount(dbUser: WithId<DbUser>): UserType {
    return {
        id: dbUser._id.toString(),
        email: dbUser.email,
        username: dbUser.username,
        ...(dbUser.usernamePending ? { usernamePending: true } : {}),
    };
}

export async function findAccountById(id: string): Promise<UserType | null> {
    const user = await (await usersCollection()).findOne({ _id: new ObjectId(id) });
    return user ? toAccount(user) : null;
}

// Whether Google has proved that the account's email is its owner's.
export async function hasVerifiedEmail(id: string): Promise<boolean> {
    const filter = { _id: new ObjectId(id), emailVerified: true };
    return (await (await usersCollection()).countDocuments(filter)) > 0;
}

export async function countAccounts(): Promise<number> {
    return await (await usersCollection()).countDocuments();
}

// When each account made since then was made.
export async function signUpsSince(since: Date): Promise<Date[]> {
    const made = (await usersCollection())
        .find({ createdAt: { $gte: since } })
        .project<{ createdAt: Date }>({ _id: 0, createdAt: 1 });
    return (await made.toArray()).map(({ createdAt }) => createdAt);
}

// Gives an account still waiting for a username this one. The unique index refuses a taken one, even
// when two people choose it at once.
export async function setChosenUsername(
    id: string,
    username: string,
): Promise<"chosen" | "taken" | "not pending"> {
    try {
        const { matchedCount } = await (
            await usersCollection()
        ).updateOne(
            { _id: new ObjectId(id), usernamePending: true },
            { $set: { username, displayUsername: username }, $unset: { usernamePending: "" } },
        );
        return matchedCount > 0 ? "chosen" : "not pending";
    } catch (e) {
        if (e instanceof MongoServerError && e.code === 11000) {
            return "taken";
        }
        throw e;
    }
}

// Creates an account through Better Auth, which stores the password (bcrypt) apart from the user,
// in its `account` collection.
export async function createAccount(
    request: CreateAccountRequest,
    headers: Headers,
): Promise<{ id: string } | null> {
    try {
        const { user } = await auth().api.signUpEmail({
            body: {
                email: request.email,
                password: request.password,
                name: request.username,
                username: request.username,
            },
            headers,
        });
        // Better Auth answers a taken email with a made-up account (it hides which emails have one),
        // whose id isn't one of MongoDB's
        if (!ObjectId.isValid(user.id)) {
            throw new AccountTakenError("email");
        }
        return { id: user.id };
    } catch (e) {
        // Refused: when it's because another account has the email or username (a sign-up at the
        // same time, stopped by the unique index), say which. Better Auth doesn't pass that on.
        const taken = signUpErrors(
            request,
            await findAccountsByUsernameOrEmail(request.username, request.email),
        );
        if (taken.email === EMAIL_TAKEN) {
            throw new AccountTakenError("email");
        }
        if (taken.username === USERNAME_TAKEN) {
            throw new AccountTakenError("username");
        }
        throw e;
    }
}

// Emails are stored in lowercase (Better Auth, and the accounts moved to it).
export async function findAccountsByUsernameOrEmail(
    username: string,
    email: string,
): Promise<UserType[]> {
    const response = await (
        await usersCollection()
    ).find({
        // a sign-up can leave it out (then sign-up's own check reports it)
        $or: [{ email: typeof email === "string" ? email.toLowerCase() : email }, { username }],
    });
    const arr = await response.toArray();
    return arr.map(toAccount);
}

export async function findAccount(filter: Filter<DbUser>): Promise<UserType | null> {
    const found = await (await usersCollection()).findOne(filter);
    return found ? toAccount(found) : null;
}
