import type { Filter } from "mongodb";
import { ObjectId } from "mongodb";
import { parseTagRename, tagsFrom } from "../tacks/tags";
import { parseTagQuery } from "../tacks/tag-query";
import { tagQueryFilter } from "../tacks/tag-query-filter";
import type { DbTack } from "../tacks/tack-repository";
import {
    getTacksByUserId,
    createTack,
    createTacks,
    updateTack,
    getTack,
    groupTagsByUserId,
    countTacksByUserId,
    deleteTackWithUserId,
    renameTagByUserId,
} from "../tacks/tack-repository";
import type { DbUser } from "../accounts/account-repository";
import { findAccount, findAccountById } from "../accounts/account-repository";
import type { UserType } from "../accounts/account";
import { chooseUsername } from "../accounts/sign-up";
import type { CreateTackFrom, PopularTag, Tack } from "../tacks/tack";
import { mergeTags, parseTackInput, titleFrom } from "../tacks/tack";
import { getText, getTitle } from "../page-content/page-content";
import type { CreateResponse, TagRenameResponse, User } from "./types";
import type { Archive, ImportResponse } from "../tacks/archive";
import { archiveKey, parseArchive, toArchive } from "../tacks/archive";

// A signed-in user: joins their account (accounts) with their tacks (tacks) and reading pages
// (page-content). Each subdomain stays independent; what crosses them lives here.

type ConstructUserFrom = UserType;
export class UserClass implements User {
    id: string;
    email: string;
    username: string;
    usernamePending?: boolean;

    constructor(createFrom: ConstructUserFrom) {
        this.id = createFrom.id;
        this.email = createFrom.email;
        this.username = createFrom.username;
        if (createFrom.usernamePending) {
            this.usernamePending = true;
        }
    }

    async chooseUsername(username: unknown): Promise<string> {
        return await chooseUsername(this.id, username);
    }

    async deleteMyTack(tackId: string): Promise<boolean> {
        return (await deleteTackWithUserId(this.id, tackId)) > 0;
    }

    async getTacksByUserId(userId: string, query?: string | null | undefined): Promise<Tack[]> {
        let filter: Filter<DbTack> | undefined;
        if (query === "") {
            return [];
        }
        if (query) {
            filter = UserClass.queryToGetTacksFilter(query);
        }
        return await getTacksByUserId(userId, filter);
    }

    async getUserByUsername(username: string): Promise<User | null> {
        return asUser(await findAccount({ username }));
    }

    async getMyPopularTags(): Promise<PopularTag[]> {
        const result = await groupTagsByUserId(this.id);
        return result;
    }

    async renameMyTag(request: unknown): Promise<TagRenameResponse> {
        const { from, to } = parseTagRename(request);
        return { to, tacks: await renameTagByUserId(this.id, from, to) };
    }

    async getTagCountsByUserId(userId: string): Promise<PopularTag[]> {
        return await groupTagsByUserId(userId);
    }

    async countTacksByUserId(userId: string): Promise<number> {
        return await countTacksByUserId(userId);
    }

    // `ownOrigin`: where tack is served, whose own pages may be fetched (lib/page-content)
    async getTackText(tackId: string, ownOrigin: string | undefined) {
        const tack = await this.getTack(tackId);
        return tack ? getText(tack.url, { ownOrigin }) : null;
    }

    async getTack(tackId: string): Promise<Tack | null> {
        return await getTack({ userId: new ObjectId(this.id), _id: new ObjectId(tackId) });
    }

    async editTags(tackId: string, tagsString: string) {
        const result = await updateTack(
            { userId: new ObjectId(this.id), _id: new ObjectId(tackId) },
            { $set: { tags: UserClass.tagsStringToTags(tagsString) } },
        );
        return result > 0;
    }

    async addTack(
        createFrom: CreateTackFrom,
        ownOrigin: string | undefined,
    ): Promise<CreateResponse> {
        const { url, tags } = parseTackInput(createFrom);
        const userId = new ObjectId(this.id);
        const existing = await getTack({ userId, url });
        if (existing) {
            const merged = mergeTags(existing.tags, tags);
            if (merged.added.length > 0) {
                await updateTack(
                    { userId, _id: new ObjectId(existing.id) },
                    { $set: { tags: merged.tags } },
                );
            }
            return { id: existing.id, alreadySaved: { addedTags: merged.added } };
        }
        const id = await createTack({
            url,
            tags,
            title: titleFrom(await getTitle(url, { ownOrigin })),
            created_at: new Date(),
            userId,
        });
        if (!id) {
            throw new Error(`failed to create tack from ${createFrom}`);
        }
        return { id };
    }

    async getMyTacks(query?: string | null): Promise<Tack[]> {
        let filter: Filter<DbTack> | undefined;
        if (query === "") {
            return [];
        }
        if (query) {
            filter = UserClass.queryToGetTacksFilter(query);
        }
        return await getTacksByUserId(this.id, filter);
    }

    async exportMyTacks(): Promise<Archive> {
        return toArchive(this.username, await getTacksByUserId(this.id), new Date());
    }

    // Adds the archive's tacks to this user, skipping ones they already have.
    async importTacks(archive: unknown): Promise<ImportResponse> {
        const incoming = parseArchive(archive);
        const seen = new Set((await getTacksByUserId(this.id)).map(archiveKey));
        const toCreate: DbTack[] = [];
        for (const tack of incoming) {
            const key = archiveKey(tack);
            if (seen.has(key)) {
                continue;
            }
            seen.add(key);
            toCreate.push({ ...tack, userId: new ObjectId(this.id) });
        }
        const imported = await createTacks(toCreate);
        return { imported, skipped: incoming.length - imported };
    }

    toObject(): UserType {
        return {
            id: this.id,
            email: this.email,
            username: this.username,
        };
    }

    // `(a | b) c -later`: see lib/tacks/tag-query.ts. Only spaces or operators finds nothing, like
    // an empty query.
    static queryToGetTacksFilter(query: string): Filter<DbTack> {
        return tagQueryFilter(parseTagQuery(query));
    }

    static tagsStringToTags(tagsString: string): string[] {
        return tagsFrom(tagsString.split(" "));
    }
}

export function asUser(account: UserType | null): User | null {
    return account ? new UserClass(account) : null;
}

export async function findUserById(id: string): Promise<User | null> {
    return asUser(await findAccountById(id));
}

export async function findUser(filter: Filter<DbUser>): Promise<User | null> {
    return asUser(await findAccount(filter));
}
