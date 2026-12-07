import type { Collection, Filter, WithId } from "mongodb";
import { ObjectId } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";

import bcrypt from "bcryptjs";
import log from "../../log";
import type { UserType } from "./account";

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
    collection = await db.collection<DbUser>("users");
    return collection;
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
    const response = await (await usersCollection()).insertOne(request);
    return { id: response.insertedId.toString() };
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
