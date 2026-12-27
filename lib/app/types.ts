import * as z from "zod";
import type { UserType } from "../accounts/account";
import type { Archive, ImportResponse } from "../tacks/archive";
import type { CreateTackFrom, PopularTag, Tack } from "../tacks/tack";

// What a signed-in user can do: their account, their tacks, and reading pages.
export interface User {
    // made with Google, username still to be chosen
    usernamePending?: boolean | undefined;
    chooseUsername(username: unknown): Promise<string>;
    deleteMyTack(tackId: string): Promise<boolean>;
    getTacksByUserId(username: string, query?: string | null): Promise<Tack[]>;
    getUserByUsername(username: string | null): Promise<User | null>;
    getMyPopularTags(): Promise<PopularTag[]>;
    renameMyTag(request: unknown): Promise<TagRenameResponse>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
    getTackText(tackId: string, ownOrigin: string | undefined): Promise<string | null>;
    getTack(arg0: string): Promise<Tack | null>;
    editTags(tackId: string, tagsString: string): Promise<boolean>;
    addTack(createFrom: CreateTackFrom, ownOrigin: string | undefined): Promise<CreateResponse>;
    getMyTacks: (query?: string | null) => Promise<Tack[]>;
    exportMyTacks(): Promise<Archive>;
    importTacks(archive: unknown): Promise<ImportResponse>;
    toObject: () => UserType;
}

// What a visitor who isn't signed in can do: read profiles.
export interface NotLoggedInUser {
    getTacksByUserId(id: string, query: string | null): Promise<Tack[]>;
    getUserByUsername(username: string): Promise<User | null>;
    getTagCountsByUserId(userId: string): Promise<PopularTag[]>;
    countTacksByUserId(userId: string): Promise<number>;
}

export const CREATE_RESPONSE = z.object({
    id: z.string(),
    // set when the url was already one of your tacks: no new tack, its new tags added to that one
    alreadySaved: z
        .strictObject({ addedTags: z.array(z.string()) })
        .optional()
        .describe("only for a url you already had"),
});
export type CreateResponse = z.infer<typeof CREATE_RESPONSE>;

// Editing or deleting a tack: whether anything changed.
export const CHANGED = z.boolean();
export type UserEditTagResponse = z.infer<typeof CHANGED>;

// A renamed tag: its new name as stored, and how many of your tacks changed.
export const TAG_RENAME_RESPONSE = z.object({
    to: z.string(),
    tacks: z.number().int().describe("how many tacks changed"),
});
export type TagRenameResponse = z.infer<typeof TAG_RENAME_RESPONSE>;
