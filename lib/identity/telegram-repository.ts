import { MongoServerError } from "mongodb";
import type { Db } from "mongodb";
import { connectToDatabase } from "../shared/mongodb";
import { hashLoginCode, loginCodeExpiresAt, newLoginCode, userIdIfUsable } from "./login-link";
import type { TelegramAccount } from "./telegram";

// Codes are made, hashed and expire like a login link's, but are kept apart: one never logs in.
type DbTelegramCode = { code_hash: string; userId: string; expires_at: Date };
type DbTelegramAccount = {
    telegram_id: number;
    userId: string;
    name: string;
    connected_at: Date;
    // the link they sent last, for tags sent right after it
    last_url?: string;
    last_url_at?: Date;
};

const TAGS_FOLLOW_WITHIN_MS = 10 * 60 * 1000;

const DUPLICATE_KEY = 11000;

let indexed: Promise<unknown> | null = null;

function createIndexes(db: Db): Promise<unknown> {
    return Promise.all([
        db.collection("telegram_codes").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
        db.collection("telegram_codes").createIndex({ code_hash: 1 }, { unique: true }),
        // one Telegram per account, and one account per Telegram
        db.collection("telegram_accounts").createIndex({ userId: 1 }, { unique: true }),
        db.collection("telegram_accounts").createIndex({ telegram_id: 1 }, { unique: true }),
    ]);
}

async function collections() {
    const { db } = await connectToDatabase();
    indexed ??= createIndexes(db).catch((e: unknown) => {
        indexed = null; // tried again on the next use
        throw e;
    });
    await indexed;
    return {
        codes: db.collection<DbTelegramCode>("telegram_codes"),
        accounts: db.collection<DbTelegramAccount>("telegram_accounts"),
    };
}

export async function createTelegramCode(userId: string, now: Date = new Date()): Promise<string> {
    const code = newLoginCode();
    const { codes } = await collections();
    await codes.insertOne({
        code_hash: hashLoginCode(code),
        userId,
        expires_at: loginCodeExpiresAt(now),
    });
    return code;
}

// Uses up a code, and gives who it's for: null if it's unknown, used or expired.
export async function consumeTelegramCode(
    code: string,
    now: Date = new Date(),
): Promise<string | null> {
    const { codes } = await collections();
    return userIdIfUsable(await codes.findOneAndDelete({ code_hash: hashLoginCode(code) }), now);
}

// Connects a Telegram to an account, in place of any it had. False if it's another account's.
export async function connectTelegram(
    userId: string,
    { id, name }: TelegramAccount,
): Promise<boolean> {
    const { accounts } = await collections();
    try {
        await accounts.updateOne(
            { userId },
            { $set: { telegram_id: id, name, connected_at: new Date() } },
            { upsert: true },
        );
        return true;
    } catch (e) {
        if (e instanceof MongoServerError && e.code === DUPLICATE_KEY) {
            return false;
        }
        throw e;
    }
}

// The account a Telegram is connected to.
export async function findTelegramUser(telegramId: number): Promise<string | null> {
    const { accounts } = await collections();
    return (await accounts.findOne({ telegram_id: telegramId }))?.userId ?? null;
}

export async function rememberTelegramUrl(telegramId: number, url: string): Promise<void> {
    const { accounts } = await collections();
    await accounts.updateOne(
        { telegram_id: telegramId },
        { $set: { last_url: url, last_url_at: new Date() } },
    );
}

// The link a Telegram sent last; null when that's too long ago for tags to be about it.
export async function lastTelegramUrl(telegramId: number): Promise<string | null> {
    const { accounts } = await collections();
    const since = new Date(Date.now() - TAGS_FOLLOW_WITHIN_MS);
    const found = await accounts.findOne({
        telegram_id: telegramId,
        last_url_at: { $gte: since },
    });
    return found?.last_url ?? null;
}

// What an account's Telegram is called; null when none is connected.
export async function telegramNameOf(userId: string): Promise<string | null> {
    const { accounts } = await collections();
    return (await accounts.findOne({ userId }))?.name ?? null;
}

export async function disconnectTelegram(userId: string): Promise<void> {
    const { accounts } = await collections();
    await accounts.deleteOne({ userId });
}
