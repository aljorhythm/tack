import type { Collection, Filter, WithId } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";

import bcrypt from "bcryptjs";
import log, { logError } from "../../log";
import type { UserType } from "./account";
import { AccountTakenError } from "./account";

const DUPLICATE_KEY = 11000;

// an account as stored in MongoDB
export type DbUser = {
    _id?: ObjectId;
    email: string;
    password: string;
    username: string;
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
    await createUniqueIndexes(users);
    collection = users;
    return collection;
}

// Unique indexes make sure no two accounts share an email or a username, even when two sign-ups
// at the same time both pass sign-up's check. MongoDB can't build one while accounts already share
// that field: then it's logged and the app carries on without it (sign-up's check still applies),
// and the next start tries again once the duplicates are gone.
async function createUniqueIndexes(users: Collection<DbUser>): Promise<void> {
    for (const field of ["email", "username"]) {
        try {
            await users.createIndex({ [field]: 1 }, { unique: true });
        } catch (e) {
            // the code name only: the message quotes the duplicate email or username
            const reason = e instanceof MongoServerError ? e.codeName : String(e);
            logError(
                `no unique index on users.${field}: accounts may already share one (${reason})`,
            );
        }
    }
}

export const saltRounds = bcrypt.genSaltSync();

function toAccount(dbUser: WithId<DbUser>): UserType {
    return {
        id: dbUser._id.toString(),
        email: dbUser.email,
        username: dbUser.username,
    };
}

export async function findAccountById(id: string): Promise<UserType | null> {
    const user = await (await usersCollection()).findOne({ _id: new ObjectId(id) });
    return user ? toAccount(user) : null;
}

export async function findAccountByEmailAndPassword(
    email: string,
    password: string,
): Promise<UserType | null> {
    const user = await (await usersCollection()).findOne({ email });

    if (!user) {
        return null;
    }

    if (!(await bcrypt.compare(password, user.password))) {
        return null;
    }

    return toAccount(user);
}

export async function createAccount(request: CreateAccountRequest): Promise<{ id: string } | null> {
    request.password = await bcrypt.hash(request.password, saltRounds);
    try {
        const response = await (await usersCollection()).insertOne(request);
        return { id: response.insertedId.toString() };
    } catch (e) {
        if (e instanceof MongoServerError && e.code === DUPLICATE_KEY) {
            throw new AccountTakenError(e.keyPattern?.username ? "username" : "email");
        }
        throw e;
    }
}

export async function findAccountsByUsernameOrEmail(
    username: string,
    email: string,
): Promise<UserType[]> {
    const response = await (await usersCollection()).find({ $or: [{ email }, { username }] });
    const arr = await response.toArray();
    return arr.map(toAccount);
}

export async function findAccount(filter: Filter<DbUser>): Promise<UserType | null> {
    const found = await (await usersCollection()).findOne(filter);
    return found ? toAccount(found) : null;
}
